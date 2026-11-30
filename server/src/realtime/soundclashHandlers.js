import { DjLounge } from "../models/DjLounge.js";
import { Track } from "../models/Track.js";
import { syncLoungeQueueToDb } from "./loungePersist.js";
import {
  broadcastQueueUpdate,
  broadcastDjAnnouncement,
  broadcastSoundclashOpen,
  broadcastSoundclashResolved,
  broadcastSoundclashUpdate,
} from "./broadcast.js";
import { isLoungeHostOrCoHost } from "../utils/loungeRoles.js";
import { buildSoundclashBanter } from "../services/soundclashBanter.js";
import { randomUUID } from "node:crypto";
import { recordCoListenForTrack } from "../services/interactions.js";
import { appendQueueEvent } from "../services/queueEvents.js";
import {
  emitSocketError,
  findLoungeMembership,
  withLiveRuntime,
} from "./socketLounge.js";

function emitSoundclashError(socket, result) {
  if (result.tie) {
    socket.emit("error", {
      message: "Soundclash is tied — host or co-DJ must pick a winner",
      code: "SOUNDCLASH_TIE",
      leaders: result.leaders,
      tallies: result.tallies,
    });
  } else {
    emitSocketError(socket, result.error);
  }
}

function announceSoundclashWinner(loungeId, runtime, result, title, aiVerbosity = "medium") {
  broadcastSoundclashResolved(loungeId, {
    battleId: result.battleId,
    winningTrackId: result.winningTrackId,
    voteCount: result.voteCount,
  });
  broadcastSoundclashUpdate(loungeId, runtime.toSoundclashSnapshot());
  broadcastQueueUpdate(loungeId, runtime, "battle");
  broadcastDjAnnouncement(loungeId, {
    text: buildSoundclashBanter({
      winnerTitle: title,
      voteCount: result.voteCount,
      tied: result.tieBroken,
      aiVerbosity,
    }),
    relatedTrackId: result.winningTrackId,
    sourceEvents: [{ type: "soundclash", battleId: result.battleId }],
  });
  appendQueueEvent({
    loungeId,
    userId: null,
    type: "battleResolved",
    payload: {
      battleId: result.battleId,
      winningTrackId: result.winningTrackId,
      voteCount: result.voteCount ?? 0,
    },
  }).catch(() => {});
}

export function registerSoundclashHandlers(socket, io) {
  socket.on("lounge:soundclash.submit", async ({ loungeId, trackId }) => {
    if (!loungeId || !trackId) return;
    const gate = await findLoungeMembership(loungeId, socket.data.user._id);
    if (gate.error) {
      emitSocketError(socket, gate.error);
      return;
    }
    const track = await Track.findById(trackId);
    if (!track) {
      emitSocketError(socket, "Track not found");
      return;
    }
    const { lounge } = gate;
    await withLiveRuntime(socket, loungeId, async (runtime) => {
      const result = runtime.submitSoundclashTrack(trackId, socket.data.user._id);
      if (!result.ok) {
        emitSocketError(socket, result.error);
        return;
      }
      broadcastSoundclashUpdate(loungeId, runtime.toSoundclashSnapshot());
      await syncLoungeQueueToDb(loungeId, runtime);

      const uniqueTracks = new Set(runtime.soundclash.submissions.map((s) => s.trackId));
      if (
        uniqueTracks.size >= 2 &&
        !runtime.hasActiveSoundclash() &&
        lounge.settings?.aiVerbosity === "high"
      ) {
        let closesAt = Date.now() + 4 * 60 * 1000;
        const np = runtime.nowPlayingTrackId
          ? await Track.findById(runtime.nowPlayingTrackId)
          : null;
        if (np?.durationSeconds) {
          closesAt = Date.now() + np.durationSeconds * 1000;
        }
        const open = runtime.openSoundclash(randomUUID(), { closesAt });
        if (open.ok) {
          broadcastSoundclashOpen(loungeId, {
            battleId: open.battleId,
            candidateTrackIds: open.candidateTrackIds,
            closesAt: open.closesAt,
          });
          broadcastSoundclashUpdate(loungeId, runtime.toSoundclashSnapshot());
          broadcastDjAnnouncement(loungeId, {
            text: "AI DJ calls a Soundclash — vote for your champion.",
            relatedTrackId: null,
            sourceEvents: [{ type: "soundclash", battleId: open.battleId }],
          });
          await syncLoungeQueueToDb(loungeId, runtime);
        }
      }
    });
  });

  socket.on("lounge:soundclash.open", async ({ loungeId }) => {
    if (!loungeId) return;
    const gate = await findLoungeMembership(loungeId, socket.data.user._id);
    if (gate.error) {
      emitSocketError(socket, gate.error);
      return;
    }
    const { lounge } = gate;
    if (
      !isLoungeHostOrCoHost(lounge, socket.data.user._id) &&
      socket.data.user.role !== "admin"
    ) {
      emitSocketError(socket, "Only the host or a co-DJ can open Soundclash");
      return;
    }
    await withLiveRuntime(socket, loungeId, async (runtime) => {
      let closesAt = null;
      const nowPlayingId = runtime.nowPlayingTrackId;
      if (nowPlayingId) {
        const np = await Track.findById(nowPlayingId);
        if (np?.durationSeconds) {
          closesAt = Date.now() + np.durationSeconds * 1000;
        }
      }
      if (!closesAt) closesAt = Date.now() + 4 * 60 * 1000;

      const battleId = randomUUID();
      const result = runtime.openSoundclash(battleId, { closesAt });
      if (!result.ok) {
        emitSocketError(socket, result.error);
        return;
      }
      broadcastSoundclashOpen(loungeId, {
        battleId: result.battleId,
        candidateTrackIds: result.candidateTrackIds,
        closesAt: result.closesAt,
      });
      broadcastSoundclashUpdate(loungeId, runtime.toSoundclashSnapshot());
      await syncLoungeQueueToDb(loungeId, runtime);
    });
  });

  socket.on("lounge:soundclash.vote", async ({ loungeId, candidateTrackId }) => {
    if (!loungeId || !candidateTrackId) return;
    const gate = await findLoungeMembership(loungeId, socket.data.user._id);
    if (gate.error) {
      emitSocketError(socket, gate.error);
      return;
    }
    await withLiveRuntime(socket, loungeId, async (runtime) => {
      const result = runtime.voteSoundclash(candidateTrackId, socket.data.user._id);
      if (!result.ok) {
        emitSocketError(socket, result.error);
        return;
      }
      broadcastSoundclashUpdate(loungeId, runtime.toSoundclashSnapshot());
      await syncLoungeQueueToDb(loungeId, runtime);
      appendQueueEvent({
        loungeId,
        userId: socket.data.user._id,
        type: "soundclashVote",
        payload: { candidateTrackId: String(candidateTrackId) },
      }).catch(() => {});
    });
  });

  socket.on("lounge:soundclash.resolve", async ({ loungeId, winningTrackId }) => {
    if (!loungeId) return;
    const gate = await findLoungeMembership(loungeId, socket.data.user._id);
    if (gate.error) {
      emitSocketError(socket, gate.error);
      return;
    }
    const { lounge } = gate;
    const forced =
      winningTrackId &&
      (isLoungeHostOrCoHost(lounge, socket.data.user._id) || socket.data.user.role === "admin");

    await withLiveRuntime(socket, loungeId, async (runtime) => {
      const result = runtime.resolveSoundclash(forced ? winningTrackId : null);
      if (!result.ok) {
        emitSoundclashError(socket, result);
        return;
      }
      const winner = await Track.findById(result.winningTrackId);
      announceSoundclashWinner(
        loungeId,
        runtime,
        result,
        winner?.title || "the winning track",
        lounge.settings?.aiVerbosity || "medium"
      );
      await syncLoungeQueueToDb(loungeId, runtime);
      runtime.recordSoundclashBattleResolved();
    });
  });

  socket.on("lounge:soundclash.play_winner", async ({ loungeId, winningTrackId }) => {
    if (!loungeId) return;
    const gate = await findLoungeMembership(loungeId, socket.data.user._id);
    if (gate.error) {
      emitSocketError(socket, gate.error);
      return;
    }
    const { lounge } = gate;
    if (
      !isLoungeHostOrCoHost(lounge, socket.data.user._id) &&
      socket.data.user.role !== "admin"
    ) {
      emitSocketError(socket, "Only the host or a co-DJ can advance playback");
      return;
    }
    const forceId =
      winningTrackId &&
      (isLoungeHostOrCoHost(lounge, socket.data.user._id) || socket.data.user.role === "admin")
        ? winningTrackId
        : null;

    await withLiveRuntime(socket, loungeId, async (runtime) => {
      if (!runtime.hasActiveSoundclash()) {
        emitSocketError(socket, "No active Soundclash battle");
        return;
      }
      const result = runtime.resolveSoundclash(forceId);
      if (!result.ok) {
        if (result.tie) {
          socket.emit("error", {
            message: "Soundclash is tied — pick a winner to play next",
            code: "SOUNDCLASH_TIE",
            leaders: result.leaders,
            tallies: result.tallies,
          });
        } else {
          emitSocketError(socket, result.error);
        }
        return;
      }
      runtime.applySegue(result.winningTrackId);
      const winner = await Track.findById(result.winningTrackId);
      announceSoundclashWinner(
        loungeId,
        runtime,
        result,
        winner?.title || "the winning track",
        lounge.settings?.aiVerbosity || "medium"
      );
      await syncLoungeQueueToDb(loungeId, runtime);
      runtime.recordSoundclashBattleResolved();
      const freshLounge = await DjLounge.findById(loungeId);
      if (freshLounge) {
        await recordCoListenForTrack(freshLounge, result.winningTrackId);
      }
    });
  });
}