import { Router } from "express";
import { DjLounge, generateInviteCode } from "../models/DjLounge.js";
import { Track } from "../models/Track.js";
import { requireAuth } from "../middleware/auth.js";
import {
  getLoungeRuntime,
  getOrCreateLoungeRuntime,
  clearLoungeRuntime,
} from "../realtime/loungeRuntime.js";
import { buildSegueDecision } from "../services/aiDj.js";
import { isValidSegue } from "../services/acousticMatch.js";
import { syncLoungeQueueToDb } from "../realtime/loungePersist.js";
import {
  broadcastQueueUpdate,
  broadcastDjAnnouncement,
  broadcastLoungeEnded,
  broadcastLoungeUpdate,
  broadcastModerationUpdate,
  broadcastSoundclashResolved,
  broadcastSoundclashUpdate,
  getRealtimeIo,
} from "../realtime/broadcast.js";
import { kickUserFromLounge } from "../realtime/kickFromLounge.js";
import { buildSoundclashBanter } from "../services/soundclashBanter.js";
import { isLoungeHost, isLoungeHostOrCoHost } from "../utils/loungeRoles.js";
import { finalizeLoungeSessionAnalytics } from "../services/sessionAnalytics.js";
import { recordCoListenForTrack } from "../services/interactions.js";
import { answerTrackQuestion } from "../services/aiDjAsk.js";
import { appendQueueEvent } from "../services/queueEvents.js";

const router = Router();

function normalizeLoungeSettings(body = {}, settings = {}) {
  const merged = {
    ...settings,
    maxParticipants: body.maxParticipants ?? settings.maxParticipants,
    bpmTolerancePct: body.bpmTolerancePct ?? settings.bpmTolerancePct,
    soundclashEnabled: body.soundclashEnabled ?? settings.soundclashEnabled,
    aiVerbosity: body.aiVerbosity ?? settings.aiVerbosity,
  };
  const max = Number(merged.maxParticipants);
  merged.maxParticipants = Number.isFinite(max) ? Math.min(50, Math.max(2, Math.round(max))) : 50;
  const bpm = Number(merged.bpmTolerancePct);
  merged.bpmTolerancePct = Number.isFinite(bpm) ? Math.min(20, Math.max(4, Math.round(bpm))) : 8;
  if (!["low", "medium", "high"].includes(merged.aiVerbosity)) {
    merged.aiVerbosity = "medium";
  }
  if (typeof merged.soundclashEnabled !== "boolean") {
    merged.soundclashEnabled = merged.soundclashEnabled !== false;
  }
  return merged;
}

router.post("/", requireAuth, async (req, res) => {
  const { vibeProfile, startingTrackId, settings } = req.body || {};
  const loungeSettings = normalizeLoungeSettings(req.body || {}, settings || {});
  let inviteCode = generateInviteCode();
  for (let i = 0; i < 5; i += 1) {
    const clash = await DjLounge.findOne({ inviteCode });
    if (!clash) break;
    inviteCode = generateInviteCode();
  }

  let currentTrackId = null;
  const queue = [];
  const requestedQueue = Array.isArray(req.body.queueTrackIds) ? req.body.queueTrackIds : null;
  if (startingTrackId) {
    const track = await Track.findById(startingTrackId);
    if (!track) {
      return res.status(400).json({ error: "startingTrackId not found" });
    }
    currentTrackId = track._id;
    if (requestedQueue?.length) {
      for (const tid of requestedQueue) {
        const t = await Track.findById(tid);
        if (t) queue.push(t._id);
      }
      if (!queue.some((id) => id.equals(track._id))) {
        queue.unshift(track._id);
      }
    } else {
      queue.push(track._id);
      const others = await Track.find({ _id: { $ne: track._id } }).limit(10);
      for (const t of others) queue.push(t._id);
    }
  }

  const lounge = await DjLounge.create({
    hostUserId: req.user._id,
    inviteCode,
    vibeProfile: vibeProfile || "High-Energy EDM",
    queue,
    currentTrackId,
    participantIds: [req.user._id],
    settings: loungeSettings,
    status: "live",
  });

  if (currentTrackId) {
    await recordCoListenForTrack(lounge, currentTrackId);
  }

  res.status(201).json({ lounge: lounge.toPublicJSON() });
});

router.get("/mine", requireAuth, async (req, res) => {
  const lounges = await DjLounge.find({
    $or: [{ hostUserId: req.user._id }, { participantIds: req.user._id }],
  }).sort({ updatedAt: -1 });
  res.json({ lounges: lounges.map((l) => l.toPublicJSON()) });
});

router.get("/invite/:code", requireAuth, async (req, res) => {
  const lounge = await DjLounge.findOne({ inviteCode: req.params.code.toUpperCase() });
  if (!lounge) {
    return res.status(404).json({ error: "Lounge not found" });
  }
  res.json({ lounge: lounge.toPublicJSON() });
});

async function addUserToLounge(lounge, userId) {
  if (lounge.status === "ended") {
    return { error: "Lounge has ended", status: 400 };
  }
  const max = lounge.settings?.maxParticipants ?? 50;
  const alreadyIn =
    lounge.hostUserId.equals(userId) || lounge.participantIds.some((id) => id.equals(userId));
  if (!alreadyIn && lounge.roomLocked) {
    return { error: "This lounge is locked — ask the host to unlock or invite you while unlocked", status: 403 };
  }
  if (!alreadyIn && lounge.participantIds.length >= max) {
    return { error: "Lounge is at capacity", status: 403 };
  }
  if (!alreadyIn) {
    lounge.participantIds.push(userId);
    await lounge.save();
  }
  return { lounge };
}

router.post("/join-by-code", requireAuth, async (req, res) => {
  const inviteCode = String(req.body?.inviteCode || "").trim().toUpperCase();
  if (!inviteCode) {
    return res.status(400).json({ error: "inviteCode is required" });
  }
  const lounge = await DjLounge.findOne({ inviteCode });
  if (!lounge) {
    return res.status(404).json({ error: "Lounge not found for that invite code" });
  }
  const result = await addUserToLounge(lounge, req.user._id);
  if (result.error) {
    return res.status(result.status).json({ error: result.error });
  }
  res.json({ lounge: result.lounge.toPublicJSON() });
});

router.post("/:id/join", requireAuth, async (req, res) => {
  const lounge = await DjLounge.findById(req.params.id);
  if (!lounge) {
    return res.status(404).json({ error: "Lounge not found" });
  }
  const result = await addUserToLounge(lounge, req.user._id);
  if (result.error) {
    return res.status(result.status).json({ error: result.error });
  }
  res.json({ lounge: result.lounge.toPublicJSON() });
});

router.post("/:id/leave", requireAuth, async (req, res) => {
  const lounge = await DjLounge.findById(req.params.id);
  if (!lounge) {
    return res.status(404).json({ error: "Lounge not found" });
  }
  if (lounge.status === "ended") {
    return res.status(400).json({ error: "Lounge has ended" });
  }
  if (lounge.hostUserId.equals(req.user._id)) {
    return res.status(400).json({
      error: "As host, use Leave lounge to exit the view, or End lounge to close the room for everyone",
    });
  }
  const wasMember = lounge.participantIds.some((id) => id.equals(req.user._id));
  if (!wasMember) {
    return res.json({ lounge: lounge.toPublicJSON() });
  }
  lounge.participantIds = lounge.participantIds.filter((id) => !id.equals(req.user._id));
  lounge.coHostUserIds = (lounge.coHostUserIds || []).filter((id) => !id.equals(req.user._id));
  await lounge.save();
  res.json({ lounge: lounge.toPublicJSON() });
});

router.post("/:id/end", requireAuth, async (req, res) => {
  const lounge = await DjLounge.findById(req.params.id);
  if (!lounge) {
    return res.status(404).json({ error: "Lounge not found" });
  }
  const isCreator = lounge.hostUserId.equals(req.user._id);
  const isAdmin = req.user.role === "admin";
  if (!isCreator && !isAdmin) {
    return res.status(403).json({ error: "Only the lounge creator (host) can end this session" });
  }
  if (lounge.status === "ended") {
    return res.status(400).json({ error: "Lounge already ended" });
  }
  lounge.status = "ended";
  lounge.endedAt = new Date();
  await lounge.save();
  const runtime = getLoungeRuntime(req.params.id);
  await finalizeLoungeSessionAnalytics(lounge, runtime);

  const loungeId = lounge._id.toString();
  clearLoungeRuntime(loungeId);
  broadcastLoungeEnded(loungeId, {
    message: "The host ended this lounge. Everyone has been disconnected.",
    endedAt: lounge.endedAt,
  });

  res.json({ lounge: lounge.toPublicJSON() });
});

router.post("/:id/ai/segue", requireAuth, async (req, res) => {
  const lounge = await DjLounge.findById(req.params.id);
  if (!lounge) {
    return res.status(404).json({ error: "Lounge not found" });
  }
  const isMember =
    lounge.hostUserId.equals(req.user._id) ||
    lounge.participantIds.some((id) => id.equals(req.user._id));
  if (!isMember) {
    return res.status(403).json({ error: "Join the lounge first" });
  }

  const { currentTrackId, candidateTrackIds, currentSentimentScore } = req.body || {};
  const runtime = (await getOrCreateLoungeRuntime(lounge)) || getLoungeRuntime(req.params.id);
  const resolvedCurrent =
    currentTrackId || runtime?.nowPlayingTrackId || lounge.currentTrackId?.toString();
  if (!resolvedCurrent) {
    return res.status(400).json({ error: "No track is currently playing" });
  }

  const currentTrack = await Track.findById(resolvedCurrent);
  if (!currentTrack) {
    return res.status(400).json({ error: "currentTrackId not found" });
  }

  let candidateIds = candidateTrackIds;
  if (!Array.isArray(candidateIds) || candidateIds.length === 0) {
    candidateIds = runtime?.sortedNextUp().map((e) => e.trackId) || [];
  }
  const candidateTracks = await Track.find({ _id: { $in: candidateIds } });
  const tol = lounge.settings?.bpmTolerancePct ?? 8;
  const decision = buildSegueDecision({
    currentTrack,
    candidateTracks,
    currentSentimentScore:
      currentSentimentScore ?? runtime?.rollingSentiment?.rollingScore ?? 0.5,
    recentTrackIds: runtime?.recentTrackIds || [],
    bpmTolerancePct: tol,
    aiVerbosity: lounge.settings?.aiVerbosity || "medium",
  });
  if (decision.error) {
    const catalog = await Track.find({ _id: { $ne: currentTrack._id } });
    const compatibleInCatalog = catalog
      .filter((t) => isValidSegue(currentTrack, t, tol))
      .map((t) => ({ id: t._id.toString(), title: t.title, camelotKey: t.acoustic?.camelotKey }))
      .slice(0, 4);
    return res.status(400).json({
      error: decision.error,
      compatibleInCatalog,
    });
  }

  if (req.body.apply === true && !isLoungeHostOrCoHost(lounge, req.user._id) && req.user.role !== "admin") {
    return res.status(403).json({ error: "Only the host or a co-DJ can apply segues" });
  }

  const preferSoundclash = req.body.preferSoundclash !== false;

  let applyBlocked = null;

  if (runtime && req.body.apply === true) {
    await runtime.runExclusive(async () => {
      let segueTrackId = decision.selectedTrackId;
      let banter = decision.transitionScript;

      if (preferSoundclash && runtime.hasActiveSoundclash()) {
        const battle = runtime.resolveSoundclash();
        if (battle.ok) {
          segueTrackId = battle.winningTrackId;
          const winner = await Track.findById(segueTrackId);
          banter = buildSoundclashBanter({
            winnerTitle: winner?.title || "the winning track",
            voteCount: battle.voteCount,
            tied: battle.tieBroken,
          });
          broadcastSoundclashResolved(lounge._id.toString(), {
            battleId: battle.battleId,
            winningTrackId: battle.winningTrackId,
            voteCount: battle.voteCount,
          });
          broadcastSoundclashUpdate(lounge._id.toString(), runtime.toSoundclashSnapshot());
        } else if (battle.tie) {
          applyBlocked = {
            status: 409,
            body: {
              error: "Soundclash is tied — resolve the battle or pass preferSoundclash: false",
              code: "SOUNDCLASH_TIE",
              leaders: battle.leaders,
              tallies: battle.tallies,
            },
          };
          return;
        }
      }

      if (applyBlocked) return;

      runtime.applySegue(segueTrackId);
      await syncLoungeQueueToDb(lounge._id, runtime);
      broadcastQueueUpdate(lounge._id.toString(), runtime, "segue");
      broadcastDjAnnouncement(lounge._id.toString(), {
        text: banter,
        relatedTrackId: segueTrackId,
        sourceEvents: decision.sourceEvents,
      });
      appendQueueEvent({
        loungeId: lounge._id,
        userId: req.user._id,
        type: "segue",
        payload: { trackId: segueTrackId, matchReason: decision.matchReason },
      }).catch(() => {});
      const freshLounge = await DjLounge.findById(lounge._id);
      if (freshLounge) {
        await recordCoListenForTrack(freshLounge, segueTrackId);
      }
    });
    if (applyBlocked) {
      return res.status(applyBlocked.status).json(applyBlocked.body);
    }
  }

  res.json(decision);
});

router.post("/:id/ai/ask", requireAuth, async (req, res) => {
  const lounge = await DjLounge.findById(req.params.id);
  if (!lounge) {
    return res.status(404).json({ error: "Lounge not found" });
  }
  if (lounge.status === "ended") {
    return res.status(400).json({ error: "Lounge has ended" });
  }
  const isMember =
    lounge.hostUserId.equals(req.user._id) ||
    lounge.participantIds.some((id) => id.equals(req.user._id));
  if (!isMember) {
    return res.status(403).json({ error: "Join the lounge first" });
  }
  const trackId =
    req.body?.trackId ||
    getLoungeRuntime(req.params.id)?.nowPlayingTrackId ||
    lounge.currentTrackId?.toString();
  if (!trackId) {
    return res.status(400).json({ error: "Nothing is playing to ask about" });
  }
  const track = await Track.findById(trackId);
  if (!track) {
    return res.status(400).json({ error: "Track not found" });
  }
  const result = answerTrackQuestion(track, req.body?.question);
  if (result.error) {
    return res.status(400).json({ error: result.error });
  }
  const runtime = getLoungeRuntime(req.params.id);
  if (runtime) {
    runtime.recordAiQuestion();
  }
  res.json({
    trackId: track._id.toString(),
    ...result,
  });
});

router.post("/:id/co-hosts", requireAuth, async (req, res) => {
  const lounge = await DjLounge.findById(req.params.id);
  if (!lounge) {
    return res.status(404).json({ error: "Lounge not found" });
  }
  if (lounge.status === "ended") {
    return res.status(400).json({ error: "Lounge has ended" });
  }
  if (!isLoungeHost(lounge, req.user._id) && req.user.role !== "admin") {
    return res.status(403).json({ error: "Only the lounge host can assign co-DJs" });
  }
  const targetUserId = req.body?.userId;
  if (!targetUserId) {
    return res.status(400).json({ error: "userId is required" });
  }
  if (lounge.hostUserId.equals(targetUserId)) {
    return res.status(400).json({ error: "The host is already the room host" });
  }
  const isListener =
    lounge.participantIds.some((id) => id.equals(targetUserId)) &&
    !lounge.hostUserId.equals(targetUserId);
  if (!isListener) {
    return res.status(400).json({ error: "Co-DJ must be a listener in this lounge" });
  }
  if (!lounge.coHostUserIds.some((id) => id.equals(targetUserId))) {
    lounge.coHostUserIds.push(targetUserId);
    await lounge.save();
    broadcastLoungeUpdate(lounge._id.toString(), lounge.toPublicJSON());
  }
  res.json({ lounge: lounge.toPublicJSON() });
});

router.delete("/:id/co-hosts/:userId", requireAuth, async (req, res) => {
  const lounge = await DjLounge.findById(req.params.id);
  if (!lounge) {
    return res.status(404).json({ error: "Lounge not found" });
  }
  if (lounge.status === "ended") {
    return res.status(400).json({ error: "Lounge has ended" });
  }
  if (!isLoungeHost(lounge, req.user._id) && req.user.role !== "admin") {
    return res.status(403).json({ error: "Only the lounge host can change co-DJs" });
  }
  const targetUserId = req.params.userId;
  lounge.coHostUserIds = (lounge.coHostUserIds || []).filter((id) => !id.equals(targetUserId));
  await lounge.save();
  broadcastLoungeUpdate(lounge._id.toString(), lounge.toPublicJSON());
  res.json({ lounge: lounge.toPublicJSON() });
});

function assertModerator(res, lounge, user) {
  if (!isLoungeHostOrCoHost(lounge, user._id) && user.role !== "admin") {
    res.status(403).json({ error: "Only the host or a co-DJ can moderate this lounge" });
    return false;
  }
  return true;
}

router.post("/:id/moderation/lock", requireAuth, async (req, res) => {
  const lounge = await DjLounge.findById(req.params.id);
  if (!lounge) return res.status(404).json({ error: "Lounge not found" });
  if (lounge.status === "ended") return res.status(400).json({ error: "Lounge has ended" });
  if (!assertModerator(res, lounge, req.user)) return;

  lounge.roomLocked = Boolean(req.body?.locked);
  await lounge.save();

  const runtime = getLoungeRuntime(lounge._id.toString());
  if (runtime) {
    runtime.setRoomLocked(lounge.roomLocked);
    broadcastModerationUpdate(lounge._id.toString(), runtime, lounge.toPublicJSON());
  } else {
    broadcastLoungeUpdate(lounge._id.toString(), lounge.toPublicJSON());
  }
  res.json({ lounge: lounge.toPublicJSON() });
});

router.post("/:id/moderation/mute", requireAuth, async (req, res) => {
  const lounge = await DjLounge.findById(req.params.id);
  if (!lounge) return res.status(404).json({ error: "Lounge not found" });
  if (lounge.status === "ended") return res.status(400).json({ error: "Lounge has ended" });
  if (!assertModerator(res, lounge, req.user)) return;

  const targetUserId = req.body?.userId;
  if (!targetUserId) return res.status(400).json({ error: "userId is required" });
  if (lounge.hostUserId.equals(targetUserId)) {
    return res.status(400).json({ error: "Cannot mute the host" });
  }
  const muted = req.body?.muted !== false;
  if (muted) {
    if (!(lounge.mutedUserIds || []).some((id) => id.equals(targetUserId))) {
      lounge.mutedUserIds = [...(lounge.mutedUserIds || []), targetUserId];
    }
  } else {
    lounge.mutedUserIds = (lounge.mutedUserIds || []).filter((id) => !id.equals(targetUserId));
  }
  await lounge.save();

  const runtime = getLoungeRuntime(lounge._id.toString());
  if (runtime) {
    runtime.setUserMuted(targetUserId, muted);
    broadcastModerationUpdate(lounge._id.toString(), runtime, lounge.toPublicJSON());
  }
  res.json({ lounge: lounge.toPublicJSON() });
});

router.post("/:id/moderation/remove", requireAuth, async (req, res) => {
  const lounge = await DjLounge.findById(req.params.id);
  if (!lounge) return res.status(404).json({ error: "Lounge not found" });
  if (lounge.status === "ended") return res.status(400).json({ error: "Lounge has ended" });
  if (!assertModerator(res, lounge, req.user)) return;

  const targetUserId = req.body?.userId;
  if (!targetUserId) return res.status(400).json({ error: "userId is required" });
  if (lounge.hostUserId.equals(targetUserId)) {
    return res.status(400).json({ error: "Cannot remove the host — transfer host first" });
  }
  lounge.participantIds = lounge.participantIds.filter((id) => !id.equals(targetUserId));
  lounge.coHostUserIds = (lounge.coHostUserIds || []).filter((id) => !id.equals(targetUserId));
  lounge.mutedUserIds = (lounge.mutedUserIds || []).filter((id) => !id.equals(targetUserId));
  await lounge.save();

  const loungeId = lounge._id.toString();
  const runtime = getLoungeRuntime(loungeId);
  const io = getRealtimeIo();
  if (runtime) {
    runtime.forceRemoveParticipant(targetUserId);
    runtime.setUserMuted(targetUserId, false);
    kickUserFromLounge(io, loungeId, targetUserId);
    broadcastModerationUpdate(loungeId, runtime, lounge.toPublicJSON());
  } else if (io) {
    kickUserFromLounge(io, loungeId, targetUserId);
    broadcastLoungeUpdate(loungeId, lounge.toPublicJSON());
  }
  res.json({ lounge: lounge.toPublicJSON() });
});

router.post("/:id/transfer-host", requireAuth, async (req, res) => {
  const lounge = await DjLounge.findById(req.params.id);
  if (!lounge) return res.status(404).json({ error: "Lounge not found" });
  if (lounge.status === "ended") return res.status(400).json({ error: "Lounge has ended" });
  if (!isLoungeHost(lounge, req.user._id) && req.user.role !== "admin") {
    return res.status(403).json({ error: "Only the current host can transfer ownership" });
  }

  const targetUserId = req.body?.userId;
  if (!targetUserId) return res.status(400).json({ error: "userId is required" });
  if (lounge.hostUserId.equals(targetUserId)) {
    return res.status(400).json({ error: "That user is already the host" });
  }
  const eligible =
    lounge.participantIds.some((id) => id.equals(targetUserId)) ||
    (lounge.coHostUserIds || []).some((id) => id.equals(targetUserId));
  if (!eligible) {
    return res.status(400).json({ error: "New host must be a participant in this lounge" });
  }

  lounge.coHostUserIds = (lounge.coHostUserIds || []).filter((id) => !id.equals(targetUserId));
  lounge.hostUserId = targetUserId;
  await lounge.save();

  const loungeId = lounge._id.toString();
  const runtime = getLoungeRuntime(loungeId);
  const pub = lounge.toPublicJSON();
  if (runtime) {
    runtime.hostUserId = targetUserId.toString();
    if (runtime.participants.has(targetUserId.toString())) {
      runtime.setHostConnected(true);
    }
    broadcastLoungeUpdate(loungeId, pub);
    broadcastQueueUpdate(loungeId, runtime, "host_transfer");
    broadcastModerationUpdate(loungeId, runtime, pub);
  } else {
    broadcastLoungeUpdate(loungeId, pub);
  }
  res.json({ lounge: pub });
});

router.get("/:id", requireAuth, async (req, res) => {
  const lounge = await DjLounge.findById(req.params.id);
  if (!lounge) {
    return res.status(404).json({ error: "Lounge not found" });
  }
  const isMember =
    lounge.hostUserId.equals(req.user._id) ||
    lounge.participantIds.some((id) => id.equals(req.user._id));
  if (!isMember) {
    return res.status(403).json({ error: "Join the lounge first" });
  }
  res.json({ lounge: lounge.toPublicJSON() });
});

export default router;