import { Interaction } from "../models/Interaction.js";
import { Track } from "../models/Track.js";

export async function buildTasteProfile(userId) {
  const interactions = await Interaction.find({ userId }).sort({ createdAt: -1 }).limit(500);
  if (interactions.length === 0) {
    return {
      trackCount: 0,
      bpmMin: null,
      bpmMax: null,
      bpmAvg: null,
      avgEnergy: null,
      avgValence: null,
      topKeys: [],
    };
  }

  const trackIds = [...new Set(interactions.map((i) => i.trackId.toString()))];
  const tracks = await Track.find({ _id: { $in: trackIds } });
  const byId = new Map(tracks.map((t) => [t._id.toString(), t]));

  let bpmMin = Infinity;
  let bpmMax = -Infinity;
  let bpmSum = 0;
  let energySum = 0;
  let valenceSum = 0;
  let n = 0;
  const keyCounts = new Map();

  for (const row of interactions) {
    const track = byId.get(row.trackId.toString());
    if (!track?.acoustic) continue;
    n += 1;
    const { bpm, camelotKey, energy, valence } = track.acoustic;
    bpmMin = Math.min(bpmMin, bpm);
    bpmMax = Math.max(bpmMax, bpm);
    bpmSum += bpm;
    energySum += energy;
    valenceSum += valence ?? 0.5;
    const k = String(camelotKey).toUpperCase();
    keyCounts.set(k, (keyCounts.get(k) || 0) + 1);
  }

  const topKeys = [...keyCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([key, count]) => ({ key, count }));

  return {
    trackCount: n,
    bpmMin: n ? Math.round(bpmMin) : null,
    bpmMax: n ? Math.round(bpmMax) : null,
    bpmAvg: n ? Math.round(bpmSum / n) : null,
    avgEnergy: n ? Number((energySum / n).toFixed(2)) : null,
    avgValence: n ? Number((valenceSum / n).toFixed(2)) : null,
    topKeys,
  };
}