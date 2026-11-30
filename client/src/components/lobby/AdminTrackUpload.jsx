import { useState } from "react";
import { api } from "../../api/client.js";
import { useAuthContext, useDashboardContext } from "../../context/index.js";
import { Panel, RoleBadge, Field } from "../ui.jsx";

const EMPTY_TRACK_FORM = {
  title: "",
  artist: "",
  durationSeconds: "240",
  audioAssetUrl: "",
  bpm: "128",
  camelotKey: "8A",
  energy: "0.75",
  valence: "0.6",
  timelineNote: "",
};

export function AdminTrackUpload() {
  const { setError } = useAuthContext();
  const { refreshTracks } = useDashboardContext();
  const [form, setForm] = useState(EMPTY_TRACK_FORM);
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState("");

  async function handleSubmit(ev) {
    ev.preventDefault();
    setError("");
    setSuccess("");
    setBusy(true);
    try {
      const durationSeconds = Number(form.durationSeconds);
      const bpm = Number(form.bpm);
      const energy = Number(form.energy);
      const valence = Number(form.valence);
      const timeline = form.timelineNote.trim()
        ? [{ ts: 0, type: "trivia", text: form.timelineNote.trim() }]
        : [];
      const res = await api.createTrack({
        title: form.title.trim(),
        artist: form.artist.trim(),
        durationSeconds,
        audioAssetUrl: form.audioAssetUrl.trim(),
        acoustic: {
          bpm,
          camelotKey: form.camelotKey.trim(),
          energy,
          valence,
        },
        timeline,
      });
      setSuccess(`Added “${res.track.title}” to the catalog.`);
      setForm(EMPTY_TRACK_FORM);
      await refreshTracks();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="label-caps">Admin</p>
          <h3 className="mt-1 text-xl font-semibold text-white">Upload acoustic profile</h3>
          <p className="mt-2 max-w-xl text-sm text-slate-400">
            Add BPM, Camelot key, energy/valence, and optional timeline metadata to the catalog.
          </p>
        </div>
        <RoleBadge role="admin" />
      </div>
      <form onSubmit={handleSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
        <Field label="Title">
          <input
            className="input-field"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
          />
        </Field>
        <Field label="Artist">
          <input
            className="input-field"
            value={form.artist}
            onChange={(e) => setForm({ ...form, artist: e.target.value })}
            required
          />
        </Field>
        <Field label="Duration (seconds)">
          <input
            type="number"
            min={1}
            className="input-field"
            value={form.durationSeconds}
            onChange={(e) => setForm({ ...form, durationSeconds: e.target.value })}
            required
          />
        </Field>
        <Field label="Audio URL (optional)">
          <input
            className="input-field"
            value={form.audioAssetUrl}
            onChange={(e) => setForm({ ...form, audioAssetUrl: e.target.value })}
          />
        </Field>
        <Field label="BPM">
          <input
            type="number"
            min={1}
            className="input-field"
            value={form.bpm}
            onChange={(e) => setForm({ ...form, bpm: e.target.value })}
            required
          />
        </Field>
        <Field label="Camelot key">
          <input
            className="input-field font-mono uppercase"
            value={form.camelotKey}
            onChange={(e) => setForm({ ...form, camelotKey: e.target.value })}
            placeholder="8A"
            required
          />
        </Field>
        <Field label="Energy (0–1)">
          <input
            type="number"
            min={0}
            max={1}
            step={0.01}
            className="input-field"
            value={form.energy}
            onChange={(e) => setForm({ ...form, energy: e.target.value })}
            required
          />
        </Field>
        <Field label="Valence (0–1)">
          <input
            type="number"
            min={0}
            max={1}
            step={0.01}
            className="input-field"
            value={form.valence}
            onChange={(e) => setForm({ ...form, valence: e.target.value })}
            required
          />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Timeline trivia (optional)">
            <textarea
              className="input-field min-h-[4.5rem] resize-y"
              value={form.timelineNote}
              onChange={(e) => setForm({ ...form, timelineNote: e.target.value })}
              placeholder="Grounding note for AI DJ banter…"
            />
          </Field>
        </div>
        <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? "Saving…" : "Publish track"}
          </button>
          {success && <p className="text-sm text-emerald-400">{success}</p>}
        </div>
      </form>
    </Panel>
  );
}
