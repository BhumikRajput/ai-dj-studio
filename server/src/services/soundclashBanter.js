import { applyVerbosityToScript } from "./aiVerbosity.js";

export function buildSoundclashBanter({ winnerTitle, voteCount, tied = false, aiVerbosity = "medium" }) {
  let raw;
  if (tied) {
    raw = `Tie break: "${winnerTitle}" goes next.`;
  } else if (voteCount <= 0) {
    raw = `"${winnerTitle}" wins Soundclash (no votes) and is up next.`;
  } else {
    const n = voteCount === 1 ? "1 vote" : `${voteCount} votes`;
    raw = `"${winnerTitle}" won Soundclash (${n}). Up next.`;
  }
  return applyVerbosityToScript(raw, aiVerbosity);
}