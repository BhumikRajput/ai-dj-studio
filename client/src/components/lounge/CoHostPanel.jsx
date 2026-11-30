import { useLoungeContext } from "../../context/index.js";
import { loungeRoleForUser, loungeRoleLabel } from "../../loungeRoles.js";
import { Panel } from "../ui.jsx";

export function CoHostPanel() {
  const {
    lounge,
    presence,
    setCoHost,
    isHostish,
    isLoungeCreator,
    liveRoom,
    setRoomLock,
    setParticipantMute,
    removeParticipant,
    transferHostTo,
  } = useLoungeContext();

  if (!liveRoom || (!isHostish && !isLoungeCreator)) return null;

  const coHostIds = new Set(lounge.coHostUserIds || []);
  const mutedIds = new Set(lounge.mutedUserIds || []);
  const participants = presence.participants || [];
  const locked = Boolean(lounge.roomLocked);

  if (participants.length === 0 && !isHostish) return null;

  return (
    <Panel className="bento-moderation p-4 sm:p-5">
      <div className="flex min-w-0 items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-white">
            Moderation
            <span className="ml-2 text-xs font-normal text-slate-400">{participants.length} here</span>
          </h2>
          <p className="text-xs text-slate-400">Co-DJs, mute, remove, lock, transfer</p>
        </div>
        {isHostish && (
          <button
            type="button"
            className={`btn-sm shrink-0 ${locked ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setRoomLock(!locked)}
          >
            {locked ? "Unlock room" : "Lock room"}
          </button>
        )}
      </div>
      {locked && (
        <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-100/90">
          New listeners cannot join until the room is unlocked.
        </p>
      )}
      <ul className="panel-scroll mt-4 max-h-80 space-y-2 overflow-y-auto pr-1">
        {participants.map((p) => {
          const role = loungeRoleForUser(lounge, p.userId);
          const isCo = coHostIds.has(p.userId);
          const isMuted = mutedIds.has(p.userId) || p.muted;
          const isHost = role === "host";
          const canPromoteCo = isLoungeCreator && role === "listener";
          const canDemoteCo = isLoungeCreator && isCo;
          return (
            <li
              key={p.userId}
              className="flex flex-col gap-2 rounded-xl border border-white/5 bg-black/20 px-3 py-2.5"
            >
              <div className="min-w-0">
                <p className="truncate text-sm text-slate-200">
                  {p.displayName}
                  {isMuted ? <span className="ml-2 rounded bg-amber-500/15 px-1.5 py-px text-xs text-amber-300">muted</span> : null}
                </p>
                <p className="text-xs capitalize text-slate-400">{loungeRoleLabel(role)}</p>
              </div>
              <div className="flex max-w-full flex-wrap gap-1.5">
                {isLoungeCreator && !isHost && (
                  <button
                    type="button"
                    className="btn-ghost btn-sm"
                    onClick={() => transferHostTo(p.userId)}
                    title="Make this user the host"
                  >
                    Transfer host
                  </button>
                )}
                {canPromoteCo && (
                  <button type="button" className="btn-ghost btn-sm" onClick={() => setCoHost(p.userId, true)}>
                    Co-DJ
                  </button>
                )}
                {canDemoteCo && (
                  <button type="button" className="btn-ghost btn-sm" onClick={() => setCoHost(p.userId, false)}>
                    Drop co-DJ
                  </button>
                )}
                {isHostish && !isHost && (
                  <>
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      onClick={() => setParticipantMute(p.userId, !isMuted)}
                    >
                      {isMuted ? "Unmute" : "Mute"}
                    </button>
                    <button
                      type="button"
                      className="btn-danger btn-sm"
                      onClick={() => {
                        if (window.confirm(`Remove ${p.displayName} from the lounge?`)) removeParticipant(p.userId);
                      }}
                    >
                      Remove
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
