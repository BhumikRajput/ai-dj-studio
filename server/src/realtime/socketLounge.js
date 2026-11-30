// Shared helpers for socket handlers (membership checks, room names, errors).

import { DjLounge } from "../models/DjLounge.js";
import { getLoungeRuntime, wrapEvent } from "./loungeRuntime.js";
import { isLoungeHostOrCoHost } from "../utils/loungeRoles.js";

export const NOT_LIVE_MESSAGE = "Lounge not live; join first";

export function loungeRoom(loungeId) {
  return `lounge:${loungeId}`;
}

export function emitSocketError(socket, message) {
  socket.emit("error", { message });
}

export function getLiveRuntimeOrEmitError(socket, loungeId) {
  const runtime = getLoungeRuntime(loungeId);
  if (!runtime) {
    emitSocketError(socket, NOT_LIVE_MESSAGE);
    return null;
  }
  return runtime;
}

// Most lounge:* handlers should run through here (runtime exists + mutex).
export async function withLiveRuntime(socket, loungeId, fn) {
  const runtime = getLiveRuntimeOrEmitError(socket, loungeId);
  if (!runtime) return;
  await runtime.runExclusive(() => fn(runtime));
}

export async function findLoungeMembership(loungeId, userId) {
  const lounge = await DjLounge.findById(loungeId);
  if (!lounge) return { error: "Lounge not found" };
  const member =
    lounge.hostUserId.equals(userId) ||
    lounge.participantIds.some((id) => id.equals(userId));
  if (!member) return { error: "Not a lounge participant" };
  return { lounge };
}

export async function findHostCoDjAccess(loungeId, user) {
  const lounge = await DjLounge.findById(loungeId);
  if (!lounge) return { error: "Lounge not found" };
  const allowed = isLoungeHostOrCoHost(lounge, user._id) || user.role === "admin";
  if (!allowed) return { error: "Only the host or a co-DJ can control playback" };
  return { lounge };
}

export function emitPresence(io, loungeId, payload) {
  io.to(loungeRoom(loungeId)).emit(
    "lounge.presence.update",
    wrapEvent("lounge.presence.update", loungeId, payload)
  );
}