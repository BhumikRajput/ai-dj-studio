import { useState } from "react";
import { useAuthContext, useDashboardContext, useLoungeContext } from "../../context/index.js";
import { Panel, Field } from "../ui.jsx";
import { shuffleTracks } from "../../utils/shuffleTracks.js";
import { api } from "../../api/client.js";

const VIBES = ["High-Energy EDM", "Lo-Fi Chill", "House / Groove", "Open Format"];

const DEFAULTS = {
  vibeProfile: "High-Energy EDM",
  maxParticipants: 50,
  bpmTolerancePct: 8,
  soundclashEnabled: true,
  aiVerbosity: "medium",
};

export function CreateLoungePanel() {
  const { setError } = useAuthContext();
  const { tracks, loadDashboard } = useDashboardContext();
  const { setLounge, setLiveRoom } = useLoungeContext();
  const [form, setForm] = useState(DEFAULTS);
  const [busy, setBusy] = useState(false);

  async function handleCreate() {
    setError("");
    if (!tracks.length) {
      setError("No tracks in the catalog — run just reset-db or log in as admin to upload audio.");
      return;
    }
    setBusy(true);
    try {
      const shuffled = shuffleTracks(tracks);
      const res = await api.createLounge({
        vibeProfile: form.vibeProfile,
        startingTrackId: shuffled[0]?.id,
        queueTrackIds: shuffled.map((t) => t.id),
        maxParticipants: Number(form.maxParticipants),
        bpmTolerancePct: Number(form.bpmTolerancePct),
        soundclashEnabled: form.soundclashEnabled,
        aiVerbosity: form.aiVerbosity,
        settings: {
          maxParticipants: Number(form.maxParticipants),
          bpmTolerancePct: Number(form.bpmTolerancePct),
          soundclashEnabled: form.soundclashEnabled,
          aiVerbosity: form.aiVerbosity,
        },
      });
      setLounge(res.lounge);
      setLiveRoom(true);
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel className="flex flex-col p-5 sm:p-6">
      <p className="label-caps">Host</p>
      <h3 className="mt-2 text-xl font-semibold text-white">Create lounge</h3>
      <p className="mt-2 text-sm text-slate-400">
        Vibe and queue settings for the room. A random opener is picked; the rest shuffles into Next Up.
      </p>
      <div className="mt-5 space-y-4">
        <Field label="Vibe profile">
          <select
            className="input-field"
            value={form.vibeProfile}
            onChange={(ev) => setForm((f) => ({ ...f, vibeProfile: ev.target.value }))}
          >
            {VIBES.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Max participants (≤50)">
            <input
              type="number"
              min={2}
              max={50}
              className="input-field"
              value={form.maxParticipants}
              onChange={(ev) => setForm((f) => ({ ...f, maxParticipants: ev.target.value }))}
            />
          </Field>
          <Field label="BPM tolerance %">
            <input
              type="number"
              min={4}
              max={20}
              className="input-field"
              value={form.bpmTolerancePct}
              onChange={(ev) => setForm((f) => ({ ...f, bpmTolerancePct: ev.target.value }))}
            />
          </Field>
        </div>
        <Field label="AI DJ verbosity">
          <select
            className="input-field"
            value={form.aiVerbosity}
            onChange={(ev) => setForm((f) => ({ ...f, aiVerbosity: ev.target.value }))}
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High (auto-opens Soundclash when ready)</option>
          </select>
        </Field>
        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-200 transition hover:border-white/20">
          <input
            type="checkbox"
            checked={form.soundclashEnabled}
            onChange={(ev) => setForm((f) => ({ ...f, soundclashEnabled: ev.target.checked }))}
          />
          Soundclash battles enabled
        </label>
      </div>
      <button
        type="button"
        className="btn-primary mt-6 w-full"
        disabled={busy}
        onClick={handleCreate}
      >
        {busy ? "Creating…" : "Create lounge"}
      </button>
    </Panel>
  );
}
