import { useDashboardContext, useLoungeContext, usePlaybackContext } from "../../context/index.js";
import { findTrack, trackTitle } from "../../utils/tracks.js";
import { Panel, Tag } from "../ui.jsx";
import { PlaybackProgress } from "../PlaybackProgress.jsx";

export function NowPlayingPanel() {
  const { tracks } = useDashboardContext();
  const {
    nowPlayingId,
    liveRoom,
    isHostish,
    hostDisconnected,
    playbackLive: playback,
    runAiSegue,
  } = useLoungeContext();
  const playbackUi = usePlaybackContext();

  const playbackStatus = playback?.status ?? "stopped";
  const nowPlaying = findTrack(tracks, nowPlayingId);
  const durationSeconds = nowPlaying?.durationSeconds ?? playbackUi?.mediaDurationSeconds ?? null;
  const positionSeconds = playbackUi?.positionSeconds ?? 0;
  const audioActuallyPlaying = playbackStatus === "playing" && playbackUi?.localStatus === "playing";
  const inOutro =
    durationSeconds != null &&
    durationSeconds > 0 &&
    positionSeconds >= Math.max(0, durationSeconds - 20);

  // One unlock prompt only (it used to be rendered twice)
  const needsTap =
    playbackStatus === "playing" &&
    (playbackUi?.needsUnlock || playbackUi?.localStatus !== "playing");

  const statusLabel =
    playbackStatus === "playing"
      ? audioActuallyPlaying
        ? "Playing"
        : "Starting…"
      : playbackStatus === "paused"
        ? "Paused"
        : "Not started";

  const statusTone =
    playbackStatus === "playing" && audioActuallyPlaying
      ? "bg-emerald-500/10 text-emerald-300 ring-emerald-500/25"
      : playbackStatus === "paused"
        ? "bg-amber-500/10 text-amber-300 ring-amber-500/25"
        : "bg-white/5 text-slate-300 ring-white/10";

  return (
    <Panel className="bento-now-playing overflow-hidden p-0">
      <div className="bg-gradient-to-br from-violet-600/30 via-fuchsia-600/10 to-transparent p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <p className="label-caps text-violet-300/90">Now playing</p>
          {liveRoom && nowPlayingId && (
            <span
              className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${statusTone}`}
            >
              {statusLabel}
            </span>
          )}
        </div>
        <h2 className="mt-1.5 line-clamp-2 text-xl font-bold tracking-tight text-white sm:text-2xl">
          {trackTitle(tracks, nowPlayingId)}
        </h2>
        {nowPlaying && (
          <div className="mt-3 flex flex-wrap gap-2">
            <Tag>{nowPlaying.acoustic.camelotKey}</Tag>
            <Tag>{Math.round(nowPlaying.acoustic.bpm)} BPM</Tag>
            <Tag>Energy {Math.round(nowPlaying.acoustic.energy * 100)}%</Tag>
          </div>
        )}

        {liveRoom && nowPlayingId && (
          <>
            <PlaybackProgress
              positionSeconds={positionSeconds}
              durationSeconds={durationSeconds}
              isPlaying={audioActuallyPlaying}
            />

            {needsTap && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-400/40 bg-violet-500/15 px-4 py-3">
                <p className="min-w-0 text-sm text-violet-100">
                  Room is playing — your browser needs one tap to output sound.
                </p>
                <button type="button" className="btn-primary btn-sm" onClick={() => playbackUi.unlockAudio()}>
                  {isHostish ? "Enable audio" : "Tap to listen"}
                </button>
              </div>
            )}

            {isHostish && !hostDisconnected && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {playbackStatus !== "playing" ? (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() =>
                      playbackStatus === "paused" ? playbackUi?.resumePlayback() : playbackUi?.startPlayback()
                    }
                  >
                    {playbackStatus === "paused" ? "▶ Resume" : "▶ Start playback"}
                  </button>
                ) : (
                  <button type="button" className="btn-ghost" onClick={() => playbackUi?.pausePlayback()}>
                    ⏸ Pause
                  </button>
                )}
              </div>
            )}

            {isHostish && inOutro && !hostDisconnected && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
                <span>Outro window — AI segue is ready.</span>
                <button
                  type="button"
                  className="btn-ghost btn-sm border-amber-400/40"
                  onClick={() => runAiSegue(false)}
                >
                  Preview segue
                </button>
              </div>
            )}

            {!isHostish && playbackStatus === "stopped" && (
              <p className="mt-4 text-sm text-slate-300">
                Waiting for the host to start playback.
              </p>
            )}
            {isHostish && playbackStatus === "stopped" && hostDisconnected && (
              <p className="mt-4 text-sm text-slate-300">Reconnect to start playback.</p>
            )}

            {!nowPlaying?.audioAssetUrl && (
              <p className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                This track has no audio URL — use /media/… paths only (not file://), then refresh or reset
                the catalog.
              </p>
            )}
          </>
        )}
      </div>
    </Panel>
  );
}
