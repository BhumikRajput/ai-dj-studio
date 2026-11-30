import { Panel } from "../ui.jsx";

export function RecommendationsRail({ items }) {
  if (!items?.length) return null;
  return (
    <Panel className="p-5 sm:p-6">
      <p className="label-caps">Recommended for you</p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((t) => (
          <li
            key={t.id}
            className="h-full rounded-xl border border-white/10 bg-black/25 px-4 py-3 transition hover:border-violet-500/30"
          >
            <p className="font-medium text-white">{t.title}</p>
            <p className="text-sm text-slate-400">{t.artist}</p>
            <p className="mt-2 text-xs text-violet-300/90">
              {t.acoustic.camelotKey} · {Math.round(t.acoustic.bpm)} BPM · score {t.score}
            </p>
            <p className="mt-1 text-xs text-slate-400">{t.reason}</p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
