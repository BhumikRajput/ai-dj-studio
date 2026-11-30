export function loungeRoleForUser(lounge, userId) {
  if (!lounge || !userId) return null;
  const id = String(userId);
  if (lounge.hostUserId === id) return "host";
  if ((lounge.coHostUserIds || []).includes(id)) return "co_dj";
  const inRoom =
    lounge.hostUserId === id || (lounge.participantIds || []).includes(id);
  return inRoom ? "listener" : null;
}

export function loungeRoleLabel(role) {
  if (!role) return null;
  return role === "co_dj" ? "Co-DJ" : role;
}
