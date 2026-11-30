export function logLoungeEvent(loungeId, type, detail = {}) {
  const row = {
    level: "info",
    loungeId: String(loungeId),
    type,
    correlationId: `lounge:${loungeId}`,
    at: new Date().toISOString(),
    ...detail,
  };
  console.log(JSON.stringify(row));
}