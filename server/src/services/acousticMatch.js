// DJ-style harmonic mixing rules (Camelot wheel + BPM tolerance).

const CAMELOT_WHEEL = [
  "1A", "2A", "3A", "4A", "5A", "6A", "7A", "8A", "9A", "10A", "11A", "12A",
  "1B", "2B", "3B", "4B", "5B", "6B", "7B", "8B", "9B", "10B", "11B", "12B",
];

function parseCamelot(key) {
  const normalized = String(key).trim().toUpperCase();
  const idx = CAMELOT_WHEEL.indexOf(normalized);
  if (idx < 0) return null;
  const letter = normalized.slice(-1);
  const number = parseInt(normalized.slice(0, -1), 10);
  return { idx, letter, number, key: normalized };
}

export function bpmDeltaPct(currentBpm, candidateBpm) {
  return (Math.abs(candidateBpm - currentBpm) / currentBpm) * 100;
}

function bpmCompatible(currentBpm, candidateBpm, tolerancePct = 8) {
  const tol = tolerancePct / 100;
  const inRange = (base, target) => Math.abs(target - base) / base <= tol;

  if (inRange(currentBpm, candidateBpm)) return true;
  const half = currentBpm * 0.5;
  const dbl = currentBpm * 2;
  return inRange(half, candidateBpm) || inRange(dbl, candidateBpm);
}

export function camelotRelation(a, b) {
  const k1 = parseCamelot(a);
  const k2 = parseCamelot(b);
  if (!k1 || !k2) return "clash";
  if (k1.key === k2.key) return "identical";
  if (k1.letter === k2.letter) {
    const diff = Math.abs(k1.number - k2.number);
    const wrap = (k1.number === 1 && k2.number === 12) || (k1.number === 12 && k2.number === 1);
    if (diff === 1 || wrap) return "adjacent";
  }
  if (k1.number === k2.number && k1.letter !== k2.letter) return "relative";
  return "clash";
}

function keysCompatible(a, b) {
  return camelotRelation(a, b) !== "clash";
}

export function harmonicCloseness(a, b) {
  const rel = camelotRelation(a, b);
  if (rel === "identical") return 1;
  if (rel === "adjacent") return 0.88;
  if (rel === "relative") return 0.78;
  return 0;
}

export function isValidSegue(currentTrack, candidateTrack, tolerancePct = 8) {
  if (!currentTrack?.acoustic || !candidateTrack?.acoustic) return false;
  const bpmOk = bpmCompatible(
    currentTrack.acoustic.bpm,
    candidateTrack.acoustic.bpm,
    tolerancePct
  );
  const keyOk = keysCompatible(currentTrack.acoustic.camelotKey, candidateTrack.acoustic.camelotKey);
  return bpmOk && keyOk;
}

function trackIdOf(track) {
  return String(track.id || track._id);
}

export function rankSegueCandidates(
  currentTrack,
  candidates,
  sentimentTrend = 0,
  recentTrackIds = [],
  tolerancePct = 8
) {
  const recent = new Set(recentTrackIds.map(String));
  return candidates
    .filter((c) => isValidSegue(currentTrack, c, tolerancePct))
    .map((c) => {
      const harmonic = harmonicCloseness(
        currentTrack.acoustic.camelotKey,
        c.acoustic.camelotKey
      );
      const targetEnergy = 0.5 + sentimentTrend * 0.25;
      const energyFit = 1 - Math.min(1, Math.abs(c.acoustic.energy - targetEnergy));
      const recency = recent.has(trackIdOf(c)) ? 0.2 : 1;
      const score = 0.5 * harmonic + 0.3 * energyFit + 0.2 * recency;
      return {
        track: c,
        score,
        harmonic,
        energyFit,
        recency,
        bpmDeltaPct: bpmDeltaPct(currentTrack.acoustic.bpm, c.acoustic.bpm),
        camelotRelation: camelotRelation(
          currentTrack.acoustic.camelotKey,
          c.acoustic.camelotKey
        ),
      };
    })
    .sort((a, b) => b.score - a.score);
}