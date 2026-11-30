export function SentimentTimeline({ points }) {
  if (!points?.length) {
    return <p className="text-xs text-slate-400">No mood samples logged for this session.</p>;
  }
  const max = Math.max(...points.map((p) => p.rollingScore), 0.01);
  return (
    <div className="mt-3 flex h-14 items-end gap-0.5 rounded-lg border border-white/5 bg-black/30 px-2 py-2">
      {points.map((p, i) => (
        <div
          key={`${p.ts}-${i}`}
          className="min-w-[3px] flex-1 rounded-sm bg-violet-500/70 transition hover:bg-violet-400"
          style={{ height: `${Math.max(8, (p.rollingScore / max) * 100)}%` }}
          title={`${(p.rollingScore * 100).toFixed(0)}% mood`}
        />
      ))}
    </div>
  );
}
