import { loungeRoleLabel } from "../loungeRoles.js";
import { useAuthContext, useLoungeContext } from "../context/index.js";
import { Shell, BrandMark, RoleBadge, Alert } from "./ui.jsx";
import { LobbyView } from "./lobby/LobbyView.jsx";
import { CoHostPanel } from "./lounge/CoHostPanel.jsx";
import { LoungeHostActions } from "./lounge/LoungeHostActions.jsx";
import { AiDjPreviewBar } from "./lounge/AiDjPreviewBar.jsx";
import { SoundclashStage } from "./lounge/SoundclashStage.jsx";
import { LoungeRoomHeader } from "./lounge/LoungeRoomHeader.jsx";
import { NowPlayingPanel } from "./lounge/NowPlayingPanel.jsx";
import { QueueNextUp } from "./lounge/QueueNextUp.jsx";
import { LoungeChatPanel } from "./lounge/LoungeChatPanel.jsx";

export function StudioDashboard() {
  const { user, logout, error } = useAuthContext();
  const { lounge, loungeRole, djBanter, liveRoom } = useLoungeContext();

  const showClash = lounge?.settings?.soundclashEnabled !== false && Boolean(liveRoom);
  const badgeRole = loungeRole ? loungeRoleLabel(loungeRole) : user.role === "admin" ? "admin" : null;

  return (
    <Shell>
      <header className="sticky top-0 z-50 border-b border-white/5 bg-[#0c0a12]/85 backdrop-blur-xl">
        <div
          className={`mx-auto flex items-center justify-between gap-3 px-4 sm:px-5 ${
            lounge ? "max-w-[90rem] py-2.5" : "max-w-6xl py-3.5"
          }`}
        >
          <BrandMark compact />
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex min-w-0 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5">
              <span className="hidden max-w-[10rem] truncate text-sm text-slate-200 sm:inline">
                {user.displayName}
              </span>
              {badgeRole ? (
                <RoleBadge role={badgeRole} />
              ) : (
                <span className="text-sm text-slate-200 sm:hidden">{user.displayName}</span>
              )}
            </div>
            <button type="button" className="btn-ghost btn-sm shrink-0" onClick={logout}>
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className={`mx-auto w-full px-4 py-6 sm:px-5 ${lounge ? "max-w-[90rem]" : "max-w-6xl"}`}>
        {/* One place for errors (the lobby used to render its own copy too) */}
        {error && (
          <div className="mb-5">
            <Alert tone="error">{error}</Alert>
          </div>
        )}

        {!lounge ? (
          <LobbyView />
        ) : (
          <>
            <LoungeRoomHeader />
            <AiDjPreviewBar message={djBanter} />
            <div className="lounge-shell">
              <div className="lounge-bento">
                <div className="bento-col">
                  <NowPlayingPanel />
                  {showClash && <SoundclashStage />}
                  <QueueNextUp />
                </div>
                <div className="bento-col">
                  <LoungeChatPanel />
                  <LoungeHostActions />
                  <CoHostPanel />
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </Shell>
  );
}
