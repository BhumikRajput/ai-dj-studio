export const LOUNGE_ROLES = ["listener", "co_dj", "host"];

export function loungeRoleForUser(lounge, userId) {
  if (!lounge || userId == null) return null;
  const id = String(userId);
  const hostId = lounge.hostUserId?.toString?.() ?? String(lounge.hostUserId);
  if (hostId === id) return "host";
  const coHosts = lounge.coHostUserIds || [];
  if (coHosts.some((cid) => (cid?.toString?.() ?? String(cid)) === id)) {
    return "co_dj";
  }
  const participants = lounge.participantIds || [];
  const inRoom =
    hostId === id ||
    participants.some((pid) => (pid?.toString?.() ?? String(pid)) === id);
  return inRoom ? "listener" : null;
}

export function isLoungeHost(lounge, userId) {
  return loungeRoleForUser(lounge, userId) === "host";
}

export function isLoungeHostOrCoHost(lounge, userId) {
  const role = loungeRoleForUser(lounge, userId);
  return role === "host" || role === "co_dj";
}