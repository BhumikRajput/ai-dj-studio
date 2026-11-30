import mongoose from "mongoose";
import { DjLounge } from "../models/DjLounge.js";

function toObjectId(id) {
  if (!id) return id;
  try {
    return new mongoose.Types.ObjectId(String(id));
  } catch {
    return null;
  }
}

// Called after queue/soundclash mutations, not on every chat line.
export async function syncLoungeQueueToDb(loungeId, runtime) {
  const queue = runtime.toPersistedQueue();
  const currentTrackId = runtime.nowPlayingTrackId;
  const $set = { queue, currentTrackId };
  if (runtime.toPersistedSoundclash) {
    const sc = runtime.toPersistedSoundclash();
    $set.soundclash = {
      active: sc.active,
      battleId: sc.battleId,
      candidates: (sc.candidates || []).map(toObjectId).filter(Boolean),
      votes: sc.votes,
      closesAt: sc.closesAt,
      submissions: (sc.submissions || [])
        .map((s) => ({
          userId: toObjectId(s.userId),
          trackId: toObjectId(s.trackId),
          submittedAt: s.submittedAt,
        }))
        .filter((s) => s.userId && s.trackId),
    };
  }
  if (typeof runtime.toSessionStatsDraft === "function") {
    $set.sessionStatsDraft = runtime.toSessionStatsDraft();
  }
  await DjLounge.updateOne({ _id: loungeId }, { $set });
}

export async function syncSessionStatsToDb(loungeId, runtime) {
  if (!runtime || typeof runtime.toSessionStatsDraft !== "function") return;
  await DjLounge.updateOne(
    { _id: loungeId, status: "live" },
    { $set: { sessionStatsDraft: runtime.toSessionStatsDraft() } }
  );
}