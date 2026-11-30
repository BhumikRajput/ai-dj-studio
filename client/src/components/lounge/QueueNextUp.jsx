import { useDashboardContext, useLoungeContext } from "../../context/index.js";
import { findTrack } from "../../utils/tracks.js";
import { Panel } from "../ui.jsx";

export function QueueNextUp() {
  const { tracks } = useDashboardContext();
  const { nextUp, hostDisconnected, voteTrack, liveRoom, setLiveRoom, socketMsg } = useLoungeContext();

  return (
    <Panel className="bento-next-up p-4 sm:p-5">
      <div className="mb-3 flex min-w-0 items-baseline justify-between gap-3">
        <h2 className="shrink-0 text-base font-semibold text-white">
          Next up
          {nextUp.length > 0 && (
            <span className="ml-2 text-xs font-normal text-slate-400">{nextUp.length} queued</span>
          )}
        </h2>
        {socketMsg && (
          <p className="min-w-0 truncate text-right text-xs text-emerald-400" role="status">
            {socketMsg}
          </p>
        )}
      </div>

      {nextUp.length === 0 ? (
        <p className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-slate-400">
          Nothing queued after this track.
        </p>
      ) : (
        <ol className="chat-scroll panel-scroll max-h-[28rem] space-y-2 overflow-x-hidden overflow-y-auto pr-1">
          {nextUp.map((row, i) => {
            const t = findTrack(tracks, row.trackId);
            return (
              <li
                key={row.trackId}
                className="flex items-center gap-3 rounded-xl border border-white/5 bg-black/25 px-3 py-2.5 transition hover:border-violet-500/25 hover:bg-violet-500/5 sm:gap-4 sm:px-4 sm:py-3"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5 text-xs font-bold text-slate-300">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-100">{t?.title ?? row.trackId.slice(-6)}</p>
                  <p className="truncate text-xs text-slate-400">
                    {t ? `${t.acoustic.camelotKey} · ${Math.round(t.acoustic.bpm)} BPM` : "—"}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-ghost btn-sm shrink-0 gap-1.5 border-violet-500/30 hover:bg-violet-500/15"
                  disabled={hostDisconnected}
                  onClick={() => voteTrack(row.trackId)}
                  aria-label={`Upvote ${t?.title ?? "track"} (${row.voteCount} votes)`}
                >
                  <span aria-hidden>▲</span>
                  <span className="tabular-nums text-violet-200">{row.voteCount}</span>
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {!liveRoom && (
        <button type="button" className="btn-ghost mt-3 w-full shrink-0" onClick={() => setLiveRoom(true)}>
          Reconnect to live room
        </button>
      )}
    </Panel>
  );
}
