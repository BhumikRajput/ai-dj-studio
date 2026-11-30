const CAMELOT_KEYS = new Set([
  "1A", "2A", "3A", "4A", "5A", "6A", "7A", "8A", "9A", "10A", "11A", "12A",
  "1B", "2B", "3B", "4B", "5B", "6B", "7B", "8B", "9B", "10B", "11B", "12B",
]);

export function validateAcousticProfile(acoustic) {
  const errors = [];
  if (!acoustic || typeof acoustic !== "object") {
    return { ok: false, errors: ["acoustic object is required"] };
  }
  const bpm = Number(acoustic.bpm);
  if (!Number.isFinite(bpm) || bpm <= 0) {
    errors.push("BPM must be a positive number");
  }
  const key = String(acoustic.camelotKey || "").trim().toUpperCase();
  if (!CAMELOT_KEYS.has(key)) {
    errors.push("camelotKey must be one of the 24 valid Camelot codes (e.g. 8A)");
  }
  for (const field of ["energy", "valence"]) {
    if (acoustic[field] === undefined || acoustic[field] === null) continue;
    const n = Number(acoustic[field]);
    if (!Number.isFinite(n) || n < 0 || n > 1) {
      errors.push(`${field} must be between 0.0 and 1.0`);
    }
  }
  return errors.length ? { ok: false, errors } : { ok: true, camelotKey: key, bpm };
}