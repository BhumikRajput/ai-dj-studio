import { useState } from "react";
import { formatDuration } from "../../utils/formatTime.js";
import { SentimentTimeline } from "./SentimentTimeline.jsx";

export function LoungeHistoryCard({ lounge, onOpen }) {
  const [open, setOpen] = useState(false);
  const stats = lounge.sessionAnalytics;
  const live = lounge.status === "live";
  return (
    <li className="rounded-xl border border-white/10 bg-black/20">
      <div className="flex w-full items-start justify-between gap-3 px-4 py-4">
        <button
          type="button"
          disabled={!live}
          onClick={() => live && onOpen(lounge.id)}
          className={`min-w-0 flex-1 text-left ${live ? "hover:opacity-90" : "cursor-default opacity-80"}`}
        >
          <span className="font-mono text-lg font-semibold text-violet-300">{lounge.inviteCode}</span>
          <p className="mt-1 text-sm text-slate-300">{lounge.vibeProfile}</p>
          <p
            className={`mt-2 inline-flex items-center gap-1.5 text-xs ${
              live ? "text-emerald-300" : "text-slate-400"
            }`}
          >
            {live && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden />}
            {live ? "Live" : "Session ended"}
          </p>
        </button>
        <div className="flex shrink-0 flex-col items-end gap-2">
          {live && (
            <button type="button" className="btn-primary btn-sm" onClick={() => onOpen(lounge.id)}>
              Rejoin
            </button>
          )}
          {stats && (
            <button
              type="button"
              className="btn-ghost btn-sm"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? "Hide stats" : "Stats"}
            </button>
          )}
        </div>
      </div>
      {open && stats && (
        <div className="border-t border-white/5 px-4 pb-4 pt-2 text-sm text-slate-400">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5">
            <dt>Duration</dt>
            <dd className="text-slate-200">{formatDuration(stats.durationSeconds)}</dd>
            <dt>Peak listeners</dt>
            <dd className="text-slate-200">{stats.peakConcurrentParticipants ?? "—"}</dd>
            <dt>Soundclashes</dt>
            <dd className="text-slate-200">{stats.soundclashBattleCount ?? 0}</dd>
            <dt>AI questions</dt>
            <dd className="text-slate-200">{stats.aiDjQuestionCount ?? 0}</dd>
          </dl>
          <p className="label-caps mt-3 text-slate-400">Room mood</p>
          <SentimentTimeline points={stats.sentimentTimeline} />
        </div>
      )}
    </li>
  );
}
