import { rankSegueCandidates } from "./acousticMatch.js";
import { applyVerbosityToScript } from "./aiVerbosity.js";

// Picks the best Next Up track vs now playing using Camelot/BPM + room mood.

function toPlainTrack(track) {
  if (track.toPublicJSON) return track.toPublicJSON();
  return track;
}

export function buildSegueDecision({
  currentTrack,
  candidateTracks,
  currentSentimentScore = 0.5,
  recentTrackIds = [],
  bpmTolerancePct = 8,
  aiVerbosity = "medium",
}) {
  const current = toPlainTrack(currentTrack);
  const candidates = candidateTracks.map(toPlainTrack);
  const sentimentTrend = (currentSentimentScore - 0.5) * 2;
  const ranked = rankSegueCandidates(
    current,
    candidates,
    sentimentTrend,
    recentTrackIds,
    bpmTolerancePct
  );
  if (ranked.length === 0) {
    const names =
      candidates.length > 0
        ? candidates.map((c) => c.title || "track").join(", ")
        : null;
    const error = names
      ? `Nothing in Next Up mixes cleanly with "${current.title}" (${names}). Need closer BPM/Camelot (±${bpmTolerancePct}%).`
      : `Next Up is empty. Add or upvote tracks first.`;
    return { error, selectedTrackId: null };
  }
  const pick = ranked[0];
  const next = pick.track;
  const timeline = next.timeline || [];
  const cite = timeline.find((e) => e.type === "trivia" || e.type === "sample_credit") || timeline[0];
  const rawScript = cite
    ? `${current.title} → ${next.title} (${pick.camelotRelation}, ${pick.bpmDeltaPct.toFixed(1)}% BPM). ${cite.text}`
    : `Next: ${next.title} (${next.acoustic.camelotKey}, ${Math.round(next.acoustic.bpm)} bpm).`;
  const transitionScript = applyVerbosityToScript(rawScript, aiVerbosity);

  return {
    selectedTrackId: next.id || String(next._id),
    matchReason: {
      bpmDeltaPct: Number(pick.bpmDeltaPct.toFixed(2)),
      camelotRelation: pick.camelotRelation,
      energyFit: Number(pick.energyFit.toFixed(2)),
    },
    transitionScript,
    sourceEvents: cite
      ? [{ ts: cite.ts, type: cite.type, text: cite.text }]
      : [],
    generatedAt: new Date().toISOString(),
  };
}