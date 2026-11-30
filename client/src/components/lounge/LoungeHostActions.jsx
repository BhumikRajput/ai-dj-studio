import { useLoungeContext } from "../../context/index.js";
import { Panel } from "../ui.jsx";

export function LoungeHostActions() {
  const { isHostish, isLoungeCreator, lounge, runAiSegue, endLoungeSession } = useLoungeContext();

  const showEnd = isLoungeCreator && lounge.status === "live";
  if (!isHostish && !showEnd) return null;

  return (
    <Panel className="bento-host p-4 sm:p-5">
      <h2 className="text-base font-semibold text-white">Host controls</h2>
      <p className="text-xs text-slate-400">AI segues and ending the session</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {isHostish && (
          <>
            <button type="button" className="btn-ghost flex-1 whitespace-nowrap" onClick={() => runAiSegue(false)}>
              Preview segue
            </button>
            <button type="button" className="btn-primary flex-1 whitespace-nowrap" onClick={() => runAiSegue(true)}>
              Apply segue
            </button>
          </>
        )}
        {showEnd && (
          <button
            type="button"
            className="btn-danger w-full"
            onClick={() => {
              if (window.confirm("End this lounge for everyone?")) endLoungeSession();
            }}
          >
            End lounge
          </button>
        )}
      </div>
    </Panel>
  );
}
