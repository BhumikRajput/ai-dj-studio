import { useState } from "react";
import { useLoungeContext } from "../../context/index.js";

export function LoungeRoomHeader() {
  const { lounge, liveRoom, presence, hostDisconnected, leaveLoungeSession, connectionRttMs } =
    useLoungeContext();
  const [copied, setCopied] = useState(false);

  const linkQuality =
    connectionRttMs == null
      ? null
      : connectionRttMs < 120
        ? "Excellent"
        : connectionRttMs < 280
          ? "Good"
          : "Fair";

  async function copyInvite() {
    try {
      await navigator.clipboard?.writeText(lounge.inviteLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable — ignore */
    }
  }

  const listeners = presence.participantCount;

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 text-sm text-slate-300">
        {liveRoom && (
          <span className="inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1 text-emerald-300 ring-1 ring-emerald-500/25">
            <span className="live-pulse" aria-hidden />
            Live
          </span>
        )}
        <span className="text-slate-400">
          Room{" "}
          <span className="font-mono text-base font-semibold tracking-wide text-violet-300">
            {lounge.inviteCode}
          </span>
        </span>
        {listeners ? (
          <span className="text-slate-400">
            <span className="font-medium text-slate-200">{listeners}</span>{" "}
            {listeners === 1 ? "listener" : "listeners"}
          </span>
        ) : null}
        {liveRoom && linkQuality && (
          <span className="text-slate-400" title={`RTT ~${connectionRttMs} ms`}>
            Link · {linkQuality}
          </span>
        )}
        {lounge.inviteLink && (
          <button type="button" className="btn-ghost btn-sm" onClick={copyInvite}>
            {copied ? "Copied ✓" : "Copy invite link"}
          </button>
        )}
        {hostDisconnected && (
          <span className="rounded-full bg-amber-500/10 px-3 py-1 text-amber-300 ring-1 ring-amber-500/25">
            Host away — queue frozen
          </span>
        )}
      </div>
      <button type="button" className="btn-ghost btn-sm shrink-0" onClick={leaveLoungeSession}>
        Leave lounge
      </button>
    </div>
  );
}
