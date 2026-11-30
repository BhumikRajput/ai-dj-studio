import { Interaction } from "../models/Interaction.js";

export async function recordCoListenForTrack(lounge, trackId) {
  if (!lounge || !trackId) return;
  const ids = new Map();
  if (lounge.hostUserId) ids.set(lounge.hostUserId.toString(), lounge.hostUserId);
  for (const pid of lounge.participantIds || []) {
    ids.set(pid.toString(), pid);
  }
  const userIds = [...ids.values()];
  if (userIds.length === 0) return;

  const docs = userIds.map((uid) => ({
    userId: uid,
    trackId,
    loungeId: lounge._id,
    playedSeconds: 120,
    completed: false,
    liked: false,
    coListenedWith: userIds.filter((id) => !id.equals(uid)),
  }));
  await Interaction.insertMany(docs, { ordered: false }).catch(() => {});
}