export function verbosityStyle(aiVerbosity = "medium") {
  const v = String(aiVerbosity || "medium").toLowerCase();
  if (v === "low") {
    return { maxSentences: 1, prefix: "" };
  }
  if (v === "high") {
    return { maxSentences: 3, prefix: "" };
  }
  return { maxSentences: 2, prefix: "" };
}

export function applyVerbosityToScript(script, aiVerbosity = "medium") {
  const text = String(script || "").trim();
  if (!text) return text;
  const { maxSentences, prefix } = verbosityStyle(aiVerbosity);
  const parts = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  const clipped = parts.slice(0, maxSentences).join(" ");
  return `${prefix}${clipped}`.trim();
}