import { Panel, Tag } from "../ui.jsx";

export function PersonalTastePanel({ taste }) {
  if (!taste) return null;
  const empty = !taste.trackCount;
  return (
    <Panel className="p-5 sm:p-6">
      <p className="label-caps">Your taste profile</p>
      {empty ? (
        <p className="mt-3 text-sm text-slate-400">
          Play tracks in a lounge (segues & Soundclash wins) to build BPM, key, and energy preferences.
        </p>
      ) : (
        <dl className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-xs text-slate-400">BPM range</dt>
            <dd className="text-lg font-semibold text-white">
              {taste.bpmMin}–{taste.bpmMax}
              <span className="ml-2 text-sm font-normal text-slate-400">avg {taste.bpmAvg}</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-400">Avg energy</dt>
            <dd className="text-lg font-semibold text-white">{Math.round((taste.avgEnergy || 0) * 100)}%</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-400">Top keys</dt>
            <dd className="mt-1 flex flex-wrap gap-1">
              {(taste.topKeys || []).map((k) => (
                <Tag key={k.key}>
                  {k.key} ×{k.count}
                </Tag>
              ))}
            </dd>
          </div>
        </dl>
      )}
    </Panel>
  );
}
