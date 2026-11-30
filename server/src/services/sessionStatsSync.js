import { syncSessionStatsToDb } from "../realtime/loungePersist.js";

const DEBOUNCE_MS = 90_000;
const timers = new Map();

export function scheduleSessionStatsPersist(loungeId, runtime) {
  if (!runtime) return;
  const id = String(loungeId);
  const existing = timers.get(id);
  if (existing) clearTimeout(existing);
  timers.set(
    id,
    setTimeout(() => {
      timers.delete(id);
      syncSessionStatsToDb(id, runtime).catch(() => {});
    }, DEBOUNCE_MS)
  );
}

export async function flushSessionStatsPersist(loungeId, runtime) {
  const id = String(loungeId);
  const existing = timers.get(id);
  if (existing) clearTimeout(existing);
  timers.delete(id);
  if (!runtime) return;
  await syncSessionStatsToDb(id, runtime);
}