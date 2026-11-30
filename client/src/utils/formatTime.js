function padTime(n) {
  return String(Math.floor(n)).padStart(2, "0");
}

export function formatPlaybackTime(seconds, durationSeconds) {
  const sec = Math.max(0, seconds ?? 0);
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const cur = `${m}:${padTime(s)}`;
  if (durationSeconds == null) return cur;
  const dm = Math.floor(durationSeconds / 60);
  const ds = Math.floor(durationSeconds % 60);
  return `${cur} / ${dm}:${padTime(ds)}`;
}

export function formatClockOnly(seconds) {
  const sec = Math.max(0, seconds ?? 0);
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${padTime(s)}`;
}

export function formatElapsedColonTotal(positionSeconds, durationSeconds) {
  const cur = formatClockOnly(positionSeconds);
  const total =
    durationSeconds != null && durationSeconds > 0
      ? formatClockOnly(durationSeconds)
      : "—:—";
  return `${cur} : ${total}`;
}

export function formatDuration(seconds) {
  if (seconds == null) return "—";
  const m = Math.floor(seconds / 60);
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return h > 0 ? `${h}h ${rem}m` : `${m}m`;
}
