import { formatClockOnly } from "../utils/formatTime.js";

export function PlaybackProgress({ positionSeconds, durationSeconds, isPlaying }) {
  const total = durationSeconds > 0 ? durationSeconds : null;
  const pos = Math.max(0, positionSeconds ?? 0);
  const pct = total ? Math.min(100, (pos / total) * 100) : 0;

  return (
    <div className="mt-5 w-full">
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-white/10"
        role="progressbar"
        aria-valuenow={total ? Math.round(pos) : undefined}
        aria-valuemin={0}
        aria-valuemax={total ? Math.round(total) : undefined}
        aria-label="Track playback position"
      >
        <div
          className={`h-full rounded-full transition-[width] duration-300 ${
            isPlaying ? "bg-gradient-to-r from-violet-400 to-fuchsia-400" : "bg-violet-400/60"
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-1.5 flex justify-between text-xs tabular-nums text-slate-400">
        <span>{formatClockOnly(pos)}</span>
        <span>{total ? formatClockOnly(total) : "—:—"}</span>
      </div>
    </div>
  );
}
