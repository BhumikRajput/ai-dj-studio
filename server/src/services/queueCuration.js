import { rankSegueCandidates } from "./acousticMatch.js";
import { syncLoungeQueueToDb } from "../realtime/loungePersist.js";
import { broadcastQueueUpdate } from "../realtime/broadcast.js";

function trackIdOf(track) {
  return String(track._id ?? track.id);
}

// Re-score Next Up after mood shifts. Upvotes still dominate; this is mostly tie-breaking.
export async function recurateQueueFromSentiment(loungeId, runtime, Track) {
  if (!runtime.nowPlayingTrackId || runtime.nextUp.length === 0) {
    return { changed: false };
  }
  const current = await Track.findById(runtime.nowPlayingTrackId);
  if (!current) return { changed: false };

  const ids = runtime.nextUp.map((e) => e.trackId);
  const tracks = await Track.find({ _id: { $in: ids } });
  const rolling = runtime.rollingSentiment?.rollingScore ?? 0.5;
  const sentimentTrend = (rolling - 0.5) * 2;
  const scoreById = new Map();
  for (const t of tracks) {
    const tid = trackIdOf(t);
    const ranked = rankSegueCandidates(
      current,
      [t],
      sentimentTrend,
      runtime.recentTrackIds,
      runtime.bpmTolerancePct
    );
    scoreById.set(tid, ranked[0]?.score ?? 0);
  }
  const changed = runtime.applyCurationScores(scoreById);
  if (changed) {
    broadcastQueueUpdate(loungeId, runtime, "sentiment");
    await syncLoungeQueueToDb(loungeId, runtime);
  }
  return { changed };
}