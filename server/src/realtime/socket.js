import { getUserFromJwtToken } from "../config/passport.js";
import { DjLounge } from "../models/DjLounge.js";
import { Track } from "../models/Track.js";
import {
  getOrCreateLoungeRuntime,
  getLoungeRuntime,
  wrapEvent,
} from "./loungeRuntime.js";
import { syncLoungeQueueToDb } from "./loungePersist.js";
import {
  broadcastChatMessage,
  broadcastChatReaction,
  broadcastChatTyping,
  broadcastPlaybackUpdate,
  broadcastQueueUpdate,
  broadcastSentimentScore,
} from "./broadcast.js";
import { sanitizeChatBody, normalizeReactionEmoji } from "../utils/sanitize.js";
import { persistChatMessage, persistChatReaction } from "../services/chatPersistence.js";
import { appendQueueEvent } from "../services/queueEvents.js";
import { analyzeChatSentiment } from "../services/chatSentiment.js";
import { recurateQueueFromSentiment } from "../services/queueCuration.js";
import { randomUUID } from "node:crypto";
import { registerSoundclashHandlers } from "./soundclashHandlers.js";
import {
  loungeRoom,
  emitSocketError,
  withLiveRuntime,
  findHostCoDjAccess,
  emitPresence,
} from "./socketLounge.js";

function emitQueueUpdate(_io, loungeId, runtime, reason) {
  broadcastQueueUpdate(loungeId, runtime, reason);
}

function emitFullState(socket, loungeId, runtime, loungePublic) {
  socket.emit(
    "lounge.state",
    wrapEvent("lounge.state", loungeId, {
      lounge: loungePublic,
      ...runtime.fullSyncPayload(),
    })
  );
}

// Lounge realtime entry point: JWT on connect, then lounge:* event wiring.
export function attachSocketHandlers(io) {
  io.use(async (socket, next) => {
    const token =
      socket.handshake.auth?.token ||
      socket.handshake.headers?.authorization?.replace(/^Bearer\s+/i, "");
    if (!token) {
      return next(new Error("Authentication required"));
    }
    const user = await getUserFromJwtToken(token);
    if (!user) {
      return next(new Error("Invalid token"));
    }
    socket.data.user = user;
    next();
  });

  io.on("connection", (socket) => {
    socket.data.joinedLounges = new Set();
    registerSoundclashHandlers(socket, io);

    async function handleJoin(loungeId) {
      if (!loungeId) return;
      const lounge = await DjLounge.findById(loungeId);
      if (!lounge) {
        socket.emit("error", wrapEvent("error", loungeId, { message: "Lounge not found" }));
        return;
      }
      if (lounge.status === "ended") {
        socket.emit(
          "lounge.ended",
          wrapEvent("lounge.ended", loungeId, { message: "This lounge has ended" })
        );
        return;
      }
      const uid = socket.data.user._id;
      const alreadyMember =
        lounge.hostUserId.equals(uid) || lounge.participantIds.some((id) => id.equals(uid));
      if (lounge.roomLocked && !alreadyMember) {
        socket.emit(
          "error",
          wrapEvent("error", loungeId, {
            message: "This lounge is locked — only existing members can connect",
          })
        );
        return;
      }
      if (!alreadyMember) {
        socket.emit("error", wrapEvent("error", loungeId, { message: "Not a lounge participant" }));
        return;
      }

      const runtime = await getOrCreateLoungeRuntime(lounge);
      if (runtime.isHost(uid)) {
        runtime.setHostConnected(true);
      }

      const isNewUser = runtime.addParticipant(
        uid,
        socket.data.user.displayName,
        socket.id
      );

      if (
        runtime.isHost(uid) &&
        runtime.playback.status === "stopped" &&
        runtime.playback.revision === 0 &&
        runtime.nowPlayingTrackId
      ) {
        const started = runtime.startPlayback();
        if (started.ok) {
          broadcastPlaybackUpdate(loungeId, runtime, "auto_start");
          emitQueueUpdate(io, loungeId, runtime, "playback");
        }
      }

      socket.join(loungeRoom(loungeId));
      socket.data.joinedLounges.add(String(loungeId));

      const loungePublic = lounge.toPublicJSON();
      loungePublic.queue = runtime.toPersistedQueue();
      loungePublic.currentTrackId = runtime.nowPlayingTrackId;

      emitFullState(socket, loungeId, runtime, loungePublic);

      if (isNewUser) {
        emitPresence(io, loungeId, {
          participantId: uid.toString(),
          action: "joined",
          participantCount: runtime.participants.size,
          displayName: socket.data.user.displayName,
        });
      }
    }

    socket.on("lounge:join", async ({ loungeId }) => {
      try {
        await handleJoin(loungeId);
      } catch (err) {
        socket.emit("error", { message: err.message || "Join failed" });
      }
    });

    socket.on("lounge:leave", ({ loungeId }) => {
      if (!loungeId) return;
      cleanupSocketFromLounge(socket, io, loungeId);
    });

    socket.on("lounge:queue.vote", async ({ loungeId, trackId }) => {
      if (!loungeId || !trackId) return;
      await withLiveRuntime(socket, loungeId, async (runtime) => {
        const result = runtime.upvote(trackId);
        if (!result.ok) {
          emitSocketError(socket, result.error);
          return;
        }
        emitQueueUpdate(io, loungeId, runtime, "vote");
        await syncLoungeQueueToDb(loungeId, runtime);
        appendQueueEvent({
          loungeId,
          userId: socket.data.user._id,
          type: "vote",
          payload: { trackId: String(trackId) },
        }).catch(() => {});
      });
    });

    socket.on("lounge:queue.add", async ({ loungeId, trackId }) => {
      if (!loungeId || !trackId) return;
      const track = await Track.findById(trackId);
      if (!track) {
        emitSocketError(socket, "Track not found");
        return;
      }
      await withLiveRuntime(socket, loungeId, async (runtime) => {
        const result = runtime.enqueueTrack(trackId, socket.data.user._id);
        if (!result.ok) {
          emitSocketError(socket, result.error);
          return;
        }
        emitQueueUpdate(io, loungeId, runtime, "enqueue");
        await syncLoungeQueueToDb(loungeId, runtime);
      });
    });

    socket.on("lounge:chat.send", async ({ loungeId, body }) => {
      if (!loungeId) return;
      const runtime = getLoungeRuntime(loungeId);
      if (!runtime) {
        socket.emit("error", wrapEvent("error", loungeId, { message: "Lounge not live — join first" }));
        return;
      }
      const trimmed = sanitizeChatBody(body);
      if (!trimmed) {
        socket.emit("error", wrapEvent("error", loungeId, { message: "Message cannot be empty" }));
        return;
      }
      const user = socket.data.user;
      if (runtime.isUserMuted(user._id)) {
        socket.emit(
          "error",
          wrapEvent("error", loungeId, { message: "You are muted and cannot chat in this lounge" })
        );
        return;
      }
      runtime.setTyping(user._id, user.displayName, false);
      broadcastChatTyping(loungeId, runtime.typingSnapshot());
      const sentiment = analyzeChatSentiment(trimmed);
      const message = runtime.addChatMessage({
        messageId: randomUUID(),
        userId: user._id.toString(),
        displayName: user.displayName,
        body: trimmed,
        sentimentBucket: sentiment.bucket,
        sentimentScore01: sentiment.score01,
        tsSeconds: Math.floor(Date.now() / 1000),
      });
      broadcastChatMessage(loungeId, message);
      persistChatMessage(message, loungeId).catch(() => {});
      appendQueueEvent({
        loungeId,
        userId: user._id,
        type: "chat",
        payload: { messageId: message.messageId, sentimentBucket: sentiment.bucket },
      }).catch(() => {});
      const rolling = runtime.recomputeRollingSentiment();
      broadcastSentimentScore(loungeId, rolling);
      runtime.recordSentimentTimelineSample(rolling);
      appendQueueEvent({
        loungeId,
        userId: null,
        type: "sentimentTick",
        payload: { rollingScore: rolling.rollingScore, sampleSize: rolling.sampleSize },
      }).catch(() => {});
      recurateQueueFromSentiment(loungeId, runtime, Track).catch(() => {});
    });

    socket.on("lounge:chat.typing", ({ loungeId, typing }) => {
      if (!loungeId) return;
      const runtime = getLoungeRuntime(loungeId);
      if (!runtime) return;
      const user = socket.data.user;
      runtime.setTyping(user._id, user.displayName, Boolean(typing));
      broadcastChatTyping(loungeId, runtime.typingSnapshot());
    });

    socket.on("lounge:chat.react", async ({ loungeId, messageId, emoji }) => {
      if (!loungeId || !messageId) return;
      const normalized = normalizeReactionEmoji(emoji);
      if (!normalized) {
        emitSocketError(socket, "Unsupported reaction");
        return;
      }
      const runtime = getLoungeRuntime(loungeId);
      if (!runtime) return;
      const result = runtime.toggleChatReaction(messageId, normalized, socket.data.user._id);
      if (!result.ok) {
        emitSocketError(socket, result.error);
        return;
      }
      broadcastChatReaction(loungeId, result.message);
      persistChatReaction(loungeId, messageId, result.message.reactions).catch(() => {});
    });

    socket.on("lounge.sync.ping", ({ loungeId, clientSentAt }) => {
      socket.emit(
        "lounge.sync.pong",
        wrapEvent("lounge.sync.pong", loungeId, {
          clientSentAt,
          serverReceivedAt: Date.now(),
        })
      );
    });

    function registerPlaybackHandler(eventName, mutate, afterSuccess) {
      socket.on(eventName, async ({ loungeId }) => {
        if (!loungeId) return;
        const gate = await findHostCoDjAccess(loungeId, socket.data.user);
        if (gate.error) {
          emitSocketError(socket, gate.error);
          return;
        }
        await withLiveRuntime(socket, loungeId, async (runtime) => {
          const result = mutate(runtime);
          if (!result.ok) {
            emitSocketError(socket, result.error);
            return;
          }
          afterSuccess(loungeId, runtime);
        });
      });
    }

    registerPlaybackHandler("lounge:playback.start", (rt) => rt.startPlayback(), (loungeId, rt) => {
      broadcastPlaybackUpdate(loungeId, rt, "start");
      emitQueueUpdate(io, loungeId, rt, "playback");
    });

    registerPlaybackHandler("lounge:playback.pause", (rt) => rt.pausePlayback(), (loungeId, rt) => {
      broadcastPlaybackUpdate(loungeId, rt, "pause");
    });

    registerPlaybackHandler("lounge:playback.resume", (rt) => rt.resumePlayback(), (loungeId, rt) => {
      broadcastPlaybackUpdate(loungeId, rt, "resume");
      emitQueueUpdate(io, loungeId, rt, "playback");
    });

    socket.on("disconnect", () => {
      for (const loungeId of socket.data.joinedLounges) {
        cleanupSocketFromLounge(socket, io, loungeId);
      }
    });
  });
}

function cleanupSocketFromLounge(socket, io, loungeId) {
  const runtime = getLoungeRuntime(loungeId);
  if (!runtime) return;

  const uid = socket.data.user._id;
  const { userLeft } = runtime.removeParticipantSocket(uid, socket.id);

  if (runtime.isHost(uid)) {
    const stillHere = runtime.participants.has(uid.toString());
    if (!stillHere) {
      runtime.setHostConnected(false);
      emitQueueUpdate(io, loungeId, runtime, "host_disconnect");
    }
  }

  if (userLeft) {
    emitPresence(io, loungeId, {
      participantId: uid.toString(),
      action: "left",
      participantCount: runtime.participants.size,
    });
  }

  socket.leave(loungeRoom(loungeId));
  socket.data.joinedLounges.delete(String(loungeId));
}