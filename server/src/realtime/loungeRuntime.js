import { aggregateRoomSentiment } from "../services/roomSentiment.js";
import {
  POSITION_STEP,
  makeEntry,
  sortedNextUp,
  normalizePositions,
  toQueueSnapshot,
  toPersistedQueue,
  applyCurationScores as applyCurationScoresImpl,
  enqueueTrack as enqueueTrackImpl,
  upvote as upvoteImpl,
} from "./loungeQueue.js";
import {
  emptyPlaybackState,
  playbackPositionAt,
  toPlaybackSnapshot,
  startPlayback as startPlaybackImpl,
  pausePlayback as pausePlaybackImpl,
  resumePlayback as resumePlaybackImpl,
  bumpPlaybackForTrackChange,
} from "./loungePlayback.js";
import {
  emptySoundclashState,
  hydrateSoundclashFromDoc,
  toSoundclashSnapshot,
  toPersistedSoundclash,
  submitSoundclashTrack as submitSoundclashTrackImpl,
  openSoundclash as openSoundclashImpl,
  voteSoundclash as voteSoundclashImpl,
  resolveSoundclash as resolveSoundclashImpl,
  hasActiveSoundclash as hasActiveSoundclashImpl,
} from "./loungeSoundclash.js";
import {
  recordSoundclashBattleResolved as recordSoundclashBattleResolvedImpl,
  recordAiQuestion as recordAiQuestionImpl,
  recordSentimentTimelineSample as recordSentimentTimelineSampleImpl,
  toSessionStatsDraft,
  restoreSessionStatsDraft,
  noteParticipantPeak,
} from "./runtimeSessionStats.js";

// One runtime per live lounge while at least one member is connected.
const runtimes = new Map();

export class LoungeRuntime {
  constructor(loungeId, {
    hostUserId,
    nowPlayingTrackId = null,
    nextUp = [],
    hostConnected = true,
    bpmTolerancePct = 8,
    soundclashEnabled = true,
    aiVerbosity = "medium",
    soundclash = null,
    roomLocked = false,
    mutedUserIds = [],
  }) {
    this.loungeId = String(loungeId);
    this.hostUserId = String(hostUserId);
    this.nowPlayingTrackId = nowPlayingTrackId ? String(nowPlayingTrackId) : null;
    this.nextUp = nextUp.map((e) => ({
      ...e,
      trackId: String(e.trackId),
      curationScore: e.curationScore ?? 0,
    }));
    this.hostConnected = hostConnected;
    this.bpmTolerancePct = bpmTolerancePct;
    this.aiVerbosity = aiVerbosity;
    this._chatHydrated = false;
    this.typingUsers = new Map();
    this.rollingSentiment = { rollingScore: 0.5, windowSeconds: 120, sampleSize: 0 };
    this.queueMutationsFrozen = false;
    this.participants = new Map();
    this.recentTrackIds = nowPlayingTrackId ? [String(nowPlayingTrackId)] : [];
    this.chatMessages = [];
    this.roomLocked = Boolean(roomLocked);
    this.mutedUserIds = new Set((mutedUserIds || []).map(String));
    this._mutation = Promise.resolve();
    this.peakParticipantCount = this.participants?.size ?? 0;
    this.soundclashBattleCount = 0;
    this.aiDjQuestionCount = 0;
    this.sentimentTimeline = [];
    this._lastSentimentSampleAtMs = 0;
    this.soundclash = soundclash || emptySoundclashState(soundclashEnabled);
    this.playback = emptyPlaybackState();
    if (this.soundclash.votesByUser == null) {
      this.soundclash.votesByUser = new Map(
        Object.entries(this.soundclash.votesByUser || this.soundclash.votes || {})
      );
    }
  }

  // Serialize socket handlers so two clients can't race on queue votes.
  runExclusive(fn) {
    const next = this._mutation.then(fn);
    this._mutation = next.catch(() => {});
    return next;
  }

  mutationsAllowed() {
    return this.hostConnected && !this.queueMutationsFrozen;
  }

  setHostConnected(connected) {
    this.hostConnected = connected;
    // If the host drops, freeze queue edits until they're back.
    this.queueMutationsFrozen = !connected;
  }

  sortedNextUp() {
    return sortedNextUp(this);
  }

  _normalizePositions() {
    normalizePositions(this);
  }

  recomputeRollingSentiment() {
    this.rollingSentiment = aggregateRoomSentiment(this.chatMessages);
    return this.rollingSentiment;
  }

  recordSoundclashBattleResolved() {
    recordSoundclashBattleResolvedImpl(this);
  }

  recordAiQuestion() {
    recordAiQuestionImpl(this);
  }

  recordSentimentTimelineSample(rolling, opts) {
    recordSentimentTimelineSampleImpl(this, rolling, opts);
  }

  toSessionStatsDraft() {
    return toSessionStatsDraft(this);
  }

  restoreSessionStatsDraft(draft) {
    restoreSessionStatsDraft(this, draft);
  }

  applyCurationScores(scoreByTrackId) {
    return applyCurationScoresImpl(this, scoreByTrackId);
  }

  toQueueSnapshot() {
    return toQueueSnapshot(this);
  }

  toPresenceSnapshot() {
    return {
      participantCount: this.participants.size,
      participants: [...this.participants.entries()].map(([userId, p]) => ({
        userId,
        displayName: p.displayName,
        muted: this.mutedUserIds.has(userId),
      })),
    };
  }

  toModerationSnapshot() {
    return {
      roomLocked: this.roomLocked,
      mutedUserIds: [...this.mutedUserIds],
    };
  }

  setRoomLocked(locked) {
    this.roomLocked = Boolean(locked);
    return { roomLocked: this.roomLocked };
  }

  setUserMuted(userId, muted) {
    const uid = String(userId);
    if (muted) this.mutedUserIds.add(uid);
    else this.mutedUserIds.delete(uid);
    return { mutedUserIds: [...this.mutedUserIds] };
  }

  isUserMuted(userId) {
    return this.mutedUserIds.has(String(userId));
  }

  forceRemoveParticipant(userId) {
    const uid = String(userId);
    if (this.participants.has(uid)) {
      this.participants.delete(uid);
      if (this.isHost(uid)) {
        this.setHostConnected(false);
      }
      return { removed: true };
    }
    return { removed: false };
  }

  toChatSnapshot() {
    return { messages: [...this.chatMessages] };
  }

  addChatMessage(fields) {
    const msg = {
      messageId: String(fields.messageId),
      userId: String(fields.userId),
      displayName: fields.displayName || "Guest",
      body: String(fields.body),
      sentimentBucket: fields.sentimentBucket || "neutral",
      sentimentScore01: fields.sentimentScore01 ?? 0.5,
      tsSeconds: fields.tsSeconds ?? Math.floor(Date.now() / 1000),
      reactions: fields.reactions ? { ...fields.reactions } : {},
      msgType: fields.msgType || "chat",
    };
    this.chatMessages.push(msg);
    if (this.chatMessages.length > 100) {
      this.chatMessages = this.chatMessages.slice(-100);
    }
    return msg;
  }

  toggleChatReaction(messageId, emoji, userId) {
    const mid = String(messageId);
    const uid = String(userId);
    const msg = this.chatMessages.find((m) => m.messageId === mid);
    if (!msg) return { ok: false, error: "Message not found" };
    if (!msg.reactions) msg.reactions = {};
    const list = [...(msg.reactions[emoji] || [])];
    const idx = list.indexOf(uid);
    if (idx >= 0) list.splice(idx, 1);
    else list.push(uid);
    if (list.length === 0) delete msg.reactions[emoji];
    else msg.reactions[emoji] = list;
    return { ok: true, message: { ...msg, reactions: { ...msg.reactions } } };
  }

  setTyping(userId, displayName, typing) {
    const uid = String(userId);
    if (typing) {
      this.typingUsers.set(uid, { displayName: displayName || "Guest", expiresAt: Date.now() + 4000 });
    } else {
      this.typingUsers.delete(uid);
    }
    return this.typingSnapshot();
  }

  typingSnapshot() {
    const now = Date.now();
    for (const [uid, row] of this.typingUsers) {
      if (row.expiresAt < now) this.typingUsers.delete(uid);
    }
    return [...this.typingUsers.entries()].map(([userId, row]) => ({
      userId,
      displayName: row.displayName,
    }));
  }

  toSoundclashSnapshot() {
    return toSoundclashSnapshot(this.soundclash);
  }

  playbackPositionAt(atMs) {
    return playbackPositionAt(this.playback, atMs);
  }

  toPlaybackSnapshot() {
    return toPlaybackSnapshot(this);
  }

  startPlayback(atMs) {
    return startPlaybackImpl(this, atMs);
  }

  pausePlayback(atMs) {
    return pausePlaybackImpl(this, atMs);
  }

  resumePlayback(atMs) {
    return resumePlaybackImpl(this, atMs);
  }

  fullSyncPayload() {
    return {
      queue: this.toQueueSnapshot(),
      playback: this.toPlaybackSnapshot(),
      presence: this.toPresenceSnapshot(),
      chat: this.toChatSnapshot(),
      sentiment: { ...this.rollingSentiment },
      soundclash: this.toSoundclashSnapshot(),
      moderation: this.toModerationSnapshot(),
    };
  }

  addParticipant(userId, displayName, socketId) {
    const uid = String(userId);
    let row = this.participants.get(uid);
    const isNewUser = !row;
    if (!row) {
      row = { displayName: displayName || "Guest", socketIds: new Set() };
      this.participants.set(uid, row);
    }
    row.socketIds.add(socketId);
    noteParticipantPeak(this);
    return isNewUser;
  }

  removeParticipantSocket(userId, socketId) {
    const uid = String(userId);
    const row = this.participants.get(uid);
    if (!row) return { removed: false, userLeft: false };
    row.socketIds.delete(socketId);
    if (row.socketIds.size === 0) {
      this.participants.delete(uid);
      return { removed: true, userLeft: true };
    }
    return { removed: true, userLeft: false };
  }

  isHost(userId) {
    return String(userId) === this.hostUserId;
  }

  enqueueTrack(trackId, addedByUserId) {
    return enqueueTrackImpl(this, trackId, addedByUserId);
  }

  upvote(trackId) {
    return upvoteImpl(this, trackId);
  }

  applySegue(nextTrackId) {
    const tid = String(nextTrackId);
    const idx = this.nextUp.findIndex((e) => e.trackId === tid);
    if (this.nowPlayingTrackId) {
      this.recentTrackIds.unshift(this.nowPlayingTrackId);
      this.recentTrackIds = this.recentTrackIds.slice(0, 20);
    }
    this.nowPlayingTrackId = tid;
    if (idx >= 0) {
      this.nextUp.splice(idx, 1);
    }
    bumpPlaybackForTrackChange(this);
    return { ok: true, reason: "segue" };
  }

  submitSoundclashTrack(trackId, userId) {
    return submitSoundclashTrackImpl(this, trackId, userId);
  }

  openSoundclash(battleId, opts) {
    return openSoundclashImpl(this, battleId, opts);
  }

  voteSoundclash(candidateTrackId, userId) {
    return voteSoundclashImpl(this, candidateTrackId, userId);
  }

  resolveSoundclash(forcedWinnerTrackId) {
    return resolveSoundclashImpl(this, forcedWinnerTrackId);
  }

  hasActiveSoundclash() {
    return hasActiveSoundclashImpl(this);
  }

  toPersistedSoundclash() {
    return toPersistedSoundclash(this.soundclash);
  }

  toPersistedQueue() {
    return toPersistedQueue(this);
  }
}

export function hydrateFromLoungeDoc(lounge) {
  const hostId = lounge.hostUserId.toString();
  const queueIds = (lounge.queue || []).map((id) => id.toString());
  const nowPlaying = lounge.currentTrackId ? lounge.currentTrackId.toString() : queueIds[0] || null;
  const rest = queueIds.filter((id) => id !== nowPlaying);
  const nextUp = rest.map((trackId, i) => makeEntry(trackId, (i + 1) * POSITION_STEP, 0, null));
  const soundclash = hydrateSoundclashFromDoc(lounge);
  const runtime = new LoungeRuntime(lounge._id.toString(), {
    hostUserId: hostId,
    nowPlayingTrackId: nowPlaying,
    nextUp,
    hostConnected: true,
    bpmTolerancePct: lounge.settings?.bpmTolerancePct ?? 8,
    soundclashEnabled: lounge.settings?.soundclashEnabled !== false,
    aiVerbosity: lounge.settings?.aiVerbosity || "medium",
    soundclash,
    roomLocked: Boolean(lounge.roomLocked),
    mutedUserIds: (lounge.mutedUserIds || []).map((id) => id.toString()),
  });
  runtime.restoreSessionStatsDraft(lounge.sessionStatsDraft);
  return runtime;
}

export async function getOrCreateLoungeRuntime(lounge) {
  const id = lounge._id.toString();
  let rt = runtimes.get(id);
  if (!rt) {
    rt = hydrateFromLoungeDoc(lounge);
    runtimes.set(id, rt);
  }
  // Chat is kept in memory; load a short history once per process restart.
  if (!rt._chatHydrated) {
    const { loadRecentChatMessages } = await import("../services/chatPersistence.js");
    const messages = await loadRecentChatMessages(lounge._id);
    if (messages.length > 0) {
      rt.chatMessages = messages;
      rt.recomputeRollingSentiment();
    }
    rt._chatHydrated = true;
  }
  return rt;
}

export function getLoungeRuntime(loungeId) {
  return runtimes.get(String(loungeId)) || null;
}

export function clearLoungeRuntime(loungeId) {
  runtimes.delete(String(loungeId));
}

// Every socket payload uses the same envelope so the client can log/route by type.
export function wrapEvent(event, loungeId, payload) {
  return {
    event,
    loungeId: String(loungeId),
    payload,
    ts: Date.now(),
  };
}