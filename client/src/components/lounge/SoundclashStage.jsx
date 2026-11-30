import { useState } from "react";
import { useAuthContext, useDashboardContext, useLoungeContext } from "../../context/index.js";
import { findTrack, trackTitle } from "../../utils/tracks.js";
import { Panel } from "../ui.jsx";

export function SoundclashStage() {
  const { user } = useAuthContext();
  const { tracks } = useDashboardContext();
  const {
    nowPlayingId,
    soundclash,
    hostDisconnected,
    isHostish,
    submitSoundclash,
    openSoundclashBattle,
    voteSoundclash,
    resolveSoundclashOnly,
    playSoundclashWinner,
  } = useLoungeContext();

  const sc = soundclash || { submissions: [], active: false, candidates: [], voteCounts: {} };
  const [pickId, setPickId] = useState("");

  const suggestionCount = sc.submissions?.length ?? 0;
  const uniqueSuggestors = new Set((sc.submissions || []).map((s) => s.trackId)).size;
  const mySubmission = (sc.submissions || []).find((s) => s.userId === user.id);
  const battleLive = Boolean(sc.active);
  const candidates = sc.candidates || [];

  const suggestable = tracks.filter((t) => t.id !== nowPlayingId);

  return (
    <Panel className="bento-soundclash p-4 sm:p-5">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="label-caps text-fuchsia-300/80">Soundclash stage</p>
          <p className="mt-1 text-sm leading-snug text-slate-400">
            Suggest a challenger. The host opens a vote, and the winner takes the next slot.
          </p>
        </div>
        {battleLive && (
          <span className="inline-flex items-center gap-2 rounded-full bg-fuchsia-500/15 px-3 py-1 text-xs font-medium text-fuchsia-200 ring-1 ring-fuchsia-500/30">
            <span className="live-pulse" aria-hidden />
            Battle live
          </span>
        )}
      </div>

      {!battleLive ? (
        <div className="mt-4 space-y-3">
          <p className="text-xs text-slate-400">
            {suggestionCount === 0
              ? "No suggestions yet — pick a track below."
              : `${suggestionCount} suggestion${suggestionCount === 1 ? "" : "s"} · ${uniqueSuggestors} unique track${uniqueSuggestors === 1 ? "" : "s"}`}
            {mySubmission && (
              <span className="text-violet-300">
                {" "}
                · yours: {trackTitle(tracks, mySubmission.trackId)}
              </span>
            )}
          </p>
          <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
            <select
              className="input-field min-w-0 flex-1 text-sm"
              value={pickId}
              onChange={(e) => setPickId(e.target.value)}
              disabled={hostDisconnected}
            >
              <option value="">Suggest a track…</option>
              {suggestable.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn-primary btn-sm shrink-0"
              disabled={!pickId || hostDisconnected}
              onClick={() => {
                submitSoundclash(pickId);
                setPickId("");
              }}
            >
              Suggest
            </button>
          </div>
          {isHostish && (
            <>
              <button
                type="button"
                className="btn-ghost w-full border-fuchsia-500/30 text-fuchsia-100 hover:bg-fuchsia-500/10"
                disabled={hostDisconnected || uniqueSuggestors < 2}
                onClick={openSoundclashBattle}
              >
                Start Soundclash (top 2 suggestions)
              </button>
              {uniqueSuggestors < 2 && (
                <p className="text-center text-xs text-slate-400">
                  Needs suggestions for at least 2 different tracks.
                </p>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <ul className="grid gap-2 sm:grid-cols-2">
            {candidates.map((tid) => {
              const t = findTrack(tracks, tid);
              const votes = sc.voteCounts?.[tid] ?? 0;
              const myVote = sc.votes?.[user.id] === tid;
              return (
                <li
                  key={tid}
                  className={`rounded-xl border px-4 py-3 transition ${
                    myVote
                      ? "border-fuchsia-400/50 bg-fuchsia-500/15"
                      : "border-white/10 bg-black/25"
                  }`}
                >
                  <p className="font-medium text-slate-100">{t?.title ?? `…${tid.slice(-6)}`}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    {votes} vote{votes === 1 ? "" : "s"}
                    {myVote ? " · your vote" : ""}
                  </p>
                  <button
                    type="button"
                    className={`${myVote ? "btn-ghost" : "btn-primary"} btn-sm mt-3 w-full`}
                    disabled={hostDisconnected}
                    aria-pressed={myVote}
                    onClick={() => voteSoundclash(tid)}
                  >
                    {myVote ? "Voted ✓" : "Vote"}
                  </button>
                </li>
              );
            })}
          </ul>
          {isHostish && (
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                className="btn-ghost min-w-0 flex-1 text-xs sm:text-sm"
                disabled={hostDisconnected}
                onClick={resolveSoundclashOnly}
              >
                Queue winner only
              </button>
              <button
                type="button"
                className="btn-primary min-w-0 flex-1 text-xs sm:text-sm"
                disabled={hostDisconnected}
                onClick={() => playSoundclashWinner()}
              >
                Play winner now
              </button>
            </div>
          )}
          {isHostish && candidates.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-slate-400">
              <span>On a tie, pick a track:</span>
              {candidates.map((tid) => (
                <button
                  key={tid}
                  type="button"
                  className="btn-ghost btn-sm"
                  onClick={() => playSoundclashWinner(tid)}
                >
                  {trackTitle(tracks, tid)}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}
