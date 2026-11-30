import { useAuthContext, useDashboardContext, useLoungeContext } from "../../context/index.js";
import { Panel } from "../ui.jsx";
import { PersonalTastePanel } from "./PersonalTastePanel.jsx";
import { RecommendationsRail } from "./RecommendationsRail.jsx";
import { LoungeHistoryCard } from "./LoungeHistoryCard.jsx";
import { AdminTrackUpload } from "./AdminTrackUpload.jsx";
import { CreateLoungePanel } from "./CreateLoungePanel.jsx";

function SectionHeading({ title, hint }) {
  return (
    <div>
      <h2 className="text-xl font-semibold tracking-tight text-white">{title}</h2>
      {hint && <p className="mt-1 text-sm text-slate-400">{hint}</p>}
    </div>
  );
}

export function LobbyView() {
  const { user } = useAuthContext();
  const { dashboard } = useDashboardContext();
  const { inviteCodeInput, setInviteCodeInput, joinSomeoneElsesLounge, rejoinLounge } =
    useLoungeContext();

  const hosted = dashboard?.lounges?.hosted || [];
  const attended = dashboard?.lounges?.attended || [];
  const quickRejoin = dashboard?.lounges?.quickRejoin || [];

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Hey{user?.displayName ? `, ${user.displayName}` : ""}
        </h1>
        <p className="mt-2 max-w-xl text-slate-400">
          Start a lounge, jump in with an invite code, or pick up where you left off.
        </p>
      </div>

      {/* Primary actions first — they used to sit below all the history panels */}
      {quickRejoin.length > 0 && (
        <section className="space-y-4" aria-labelledby="rejoin-heading">
          <div className="flex items-center gap-2">
            <span className="live-pulse" aria-hidden />
            <h2 id="rejoin-heading" className="text-xl font-semibold tracking-tight text-white">
              Live now
            </h2>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {quickRejoin.map((l) => (
              <li key={l.id}>
                <button
                  type="button"
                  onClick={() => rejoinLounge(l.id)}
                  className="group w-full rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-4 text-left transition hover:border-emerald-400/60 hover:bg-emerald-500/15"
                >
                  <span className="font-mono text-lg font-semibold tracking-wide text-emerald-200">
                    {l.inviteCode}
                  </span>
                  <p className="mt-1 text-sm text-slate-300">{l.vibeProfile}</p>
                  <p className="mt-3 text-xs font-medium text-emerald-300 transition group-hover:translate-x-0.5">
                    Rejoin lounge →
                  </p>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-4">
        <SectionHeading
          title="Start or join a lounge"
          hint="Spin up a room with the full catalog in the queue, or enter a friend’s invite code."
        />
        <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <CreateLoungePanel />
          <Panel className="flex flex-col p-5 sm:p-6">
            <p className="label-caps">Guest</p>
            <h3 className="mt-2 text-xl font-semibold text-white">
              Join with code
            </h3>
            <p className="mt-2 text-sm text-slate-400">Ask the host for their lounge code.</p>
            <form onSubmit={joinSomeoneElsesLounge} className="mt-5 flex flex-col gap-3">
              <input
                className="input-field py-3 text-center font-mono text-lg uppercase tracking-[0.25em]"
                placeholder="SP-XXXX"
                aria-label="Lounge invite code"
                value={inviteCodeInput}
                onChange={(ev) => setInviteCodeInput(ev.target.value)}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
              />
              <button
                type="submit"
                className="btn-primary w-full"
                disabled={!inviteCodeInput?.trim()}
              >
                Join lounge
              </button>
            </form>
          </Panel>
        </div>
      </section>

      {(dashboard?.tasteProfile || dashboard?.recommendations?.length > 0) && (
        <section className="space-y-4">
          <SectionHeading title="For you" />
          <PersonalTastePanel taste={dashboard?.tasteProfile} />
          <RecommendationsRail items={dashboard?.recommendations} />
        </section>
      )}

      <section className="space-y-4">
        <SectionHeading title="Your lounges" />
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel className="p-5 sm:p-6">
            <h3 className="text-lg font-semibold text-white">Hosted</h3>
            {hosted.length === 0 ? (
              <p className="mt-3 text-sm text-slate-400">No hosted sessions yet.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {hosted.map((l) => (
                  <LoungeHistoryCard key={l.id} lounge={l} onOpen={rejoinLounge} />
                ))}
              </ul>
            )}
          </Panel>
          <Panel className="p-5 sm:p-6">
            <h3 className="text-lg font-semibold text-white">Joined</h3>
            {attended.length === 0 ? (
              <p className="mt-3 text-sm text-slate-400">No joined sessions yet.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {attended.map((l) => (
                  <LoungeHistoryCard key={l.id} lounge={l} onOpen={rejoinLounge} />
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </section>

      {user?.role === "admin" && <AdminTrackUpload />}
    </div>
  );
}
