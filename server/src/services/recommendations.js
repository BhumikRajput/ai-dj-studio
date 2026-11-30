import { Interaction } from "../models/Interaction.js";
import { Track } from "../models/Track.js";

function acousticScore(track, profile) {
  if (!profile?.bpmAvg || !track?.acoustic) return 0.3;
  const bpmDist = Math.abs(track.acoustic.bpm - profile.bpmAvg) / Math.max(profile.bpmAvg, 1);
  const bpmFit = Math.max(0, 1 - bpmDist / 0.25);
  const energyFit =
    profile.avgEnergy == null ? 0.5 : 1 - Math.min(1, Math.abs(track.acoustic.energy - profile.avgEnergy));
  const topKeys = new Set((profile.topKeys || []).map((k) => k.key));
  const keyBoost = topKeys.has(String(track.acoustic.camelotKey).toUpperCase()) ? 0.25 : 0;
  return 0.45 * bpmFit + 0.35 * energyFit + keyBoost;
}

export async function buildRecommendations(userId, tasteProfile, limit = 8) {
  const tracks = await Track.find().sort({ createdAt: 1 });
  const heard = new Set(
    (await Interaction.find({ userId }).select("trackId")).map((i) => i.trackId.toString())
  );

  const myLounges = new Set(
    (await Interaction.find({ userId }).select("loungeId")).map((i) => i.loungeId.toString())
  );

  const neighborTracks = new Map();
  if (myLounges.size > 0) {
    const coListen = await Interaction.find({
      loungeId: { $in: [...myLounges] },
      userId: { $ne: userId },
    })
      .select("userId trackId")
      .limit(400);
    for (const row of coListen) {
      const tid = row.trackId.toString();
      neighborTracks.set(tid, (neighborTracks.get(tid) || 0) + 1);
    }
  }
  const maxNeighbor = Math.max(1, ...neighborTracks.values(), 0);

  const ranked = tracks
    .map((t) => {
      const id = t._id.toString();
      const content = acousticScore(t, tasteProfile);
      const cf = (neighborTracks.get(id) || 0) / maxNeighbor;
      const score = 0.55 * content + 0.45 * cf;
      const novelty = heard.has(id) ? 0.85 : 1;
      return {
        track: t.toPublicJSON(),
        score: score * novelty,
        reason:
          cf > 0.2
            ? "Listeners in your lounges also played this"
            : "Matches your BPM and energy profile",
      };
    })
    .filter((r) => !heard.has(r.track.id) || r.score > 0.35)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return ranked.map((r) => ({
    ...r.track,
    score: Number(r.score.toFixed(3)),
    reason: r.reason,
  }));
}