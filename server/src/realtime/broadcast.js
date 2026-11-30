import { wrapEvent } from "./loungeRuntime.js";

let ioRef = null;

// Called once from index.js so route code can emit without importing socket.js.
export function setRealtimeIo(io) {
  ioRef = io;
}

export function broadcastQueueUpdate(loungeId, runtime, reason) {
  if (!ioRef) return;
  ioRef.to(`lounge:${loungeId}`).emit(
    "lounge.queue.update",
    wrapEvent("lounge.queue.update", loungeId, {
      queue: runtime.toQueueSnapshot(),
      playback: runtime.toPlaybackSnapshot(),
      reason,
    })
  );
}

export function broadcastPlaybackUpdate(loungeId, runtime, reason) {
  if (!ioRef) return;
  ioRef.to(`lounge:${loungeId}`).emit(
    "lounge.playback.update",
    wrapEvent("lounge.playback.update", loungeId, {
      playback: runtime.toPlaybackSnapshot(),
      reason,
    })
  );
}

export function broadcastChatMessage(loungeId, message) {
  if (!ioRef) return;
  ioRef.to(`lounge:${loungeId}`).emit(
    "lounge.chat.message",
    wrapEvent("lounge.chat.message", loungeId, message)
  );
}

export function broadcastChatReaction(loungeId, message) {
  if (!ioRef) return;
  ioRef.to(`lounge:${loungeId}`).emit(
    "lounge.chat.reaction",
    wrapEvent("lounge.chat.reaction", loungeId, message)
  );
}

export function broadcastChatTyping(loungeId, typingUsers) {
  if (!ioRef) return;
  ioRef.to(`lounge:${loungeId}`).emit(
    "lounge.chat.typing",
    wrapEvent("lounge.chat.typing", loungeId, { typingUsers })
  );
}

export function broadcastSentimentScore(loungeId, sentiment) {
  if (!ioRef) return;
  ioRef.to(`lounge:${loungeId}`).emit(
    "lounge.sentiment.score",
    wrapEvent("lounge.sentiment.score", loungeId, { ...sentiment })
  );
}

export function broadcastDjAnnouncement(loungeId, payload) {
  if (!ioRef) return;
  ioRef.to(`lounge:${loungeId}`).emit(
    "lounge.ai.dj_announcement",
    wrapEvent("lounge.ai.dj_announcement", loungeId, payload)
  );
}

export function broadcastLoungeUpdate(loungeId, loungePublic) {
  if (!ioRef) return;
  ioRef.to(`lounge:${loungeId}`).emit(
    "lounge.lounge.update",
    wrapEvent("lounge.lounge.update", loungeId, { lounge: loungePublic })
  );
}

export function broadcastModerationUpdate(loungeId, runtime, loungePublic) {
  if (!ioRef) return;
  ioRef.to(`lounge:${loungeId}`).emit(
    "lounge.moderation.update",
    wrapEvent("lounge.moderation.update", loungeId, {
      lounge: loungePublic,
      moderation: runtime.toModerationSnapshot(),
      presence: runtime.toPresenceSnapshot(),
    })
  );
}

export function getRealtimeIo() {
  return ioRef;
}

export function broadcastSoundclashOpen(loungeId, payload) {
  if (!ioRef) return;
  ioRef.to(`lounge:${loungeId}`).emit(
    "lounge.soundclash.open",
    wrapEvent("lounge.soundclash.open", loungeId, payload)
  );
}

export function broadcastSoundclashUpdate(loungeId, snapshot) {
  if (!ioRef) return;
  ioRef.to(`lounge:${loungeId}`).emit(
    "lounge.soundclash.update",
    wrapEvent("lounge.soundclash.update", loungeId, snapshot)
  );
}

export function broadcastSoundclashResolved(loungeId, payload) {
  if (!ioRef) return;
  ioRef.to(`lounge:${loungeId}`).emit(
    "lounge.soundclash.resolved",
    wrapEvent("lounge.soundclash.resolved", loungeId, payload)
  );
}

export function broadcastLoungeEnded(loungeId, payload) {
  if (!ioRef) return;
  const room = `lounge:${loungeId}`;
  ioRef.to(room).emit("lounge.ended", wrapEvent("lounge.ended", loungeId, payload));
  // Force everyone out so stale sockets don't keep mutating a dead runtime.
  ioRef.in(room).disconnectSockets(true);
}