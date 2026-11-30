// Average chat mood over the last N seconds (0 = bad, 1 = good).
export const DEFAULT_SENTIMENT_WINDOW_SECONDS = 120;

export function aggregateRoomSentiment(messages, opts = {}) {
  const windowSeconds = opts.windowSeconds ?? DEFAULT_SENTIMENT_WINDOW_SECONDS;
  const now = opts.nowSeconds ?? Math.floor(Date.now() / 1000);
  const cutoff = now - windowSeconds;
  const inWindow = (messages || []).filter((m) => m.tsSeconds >= cutoff);
  if (inWindow.length === 0) {
    return { rollingScore: 0.5, windowSeconds, sampleSize: 0 };
  }
  let sum = 0;
  for (const m of inWindow) {
    sum += m.sentimentScore01 ?? 0.5;
  }
  return {
    rollingScore: sum / inWindow.length,
    windowSeconds,
    sampleSize: inWindow.length,
  };
}