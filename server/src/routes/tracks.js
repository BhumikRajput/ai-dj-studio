import { Router } from "express";
import { Track } from "../models/Track.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validateAcousticProfile } from "../services/validateAcousticProfile.js";

const router = Router();

router.get("/", async (_req, res) => {
  const tracks = await Track.find().sort({ createdAt: 1 });
  res.json({ tracks: tracks.map((t) => t.toPublicJSON()) });
});

router.get("/:id", async (req, res) => {
  const track = await Track.findById(req.params.id);
  if (!track) {
    return res.status(404).json({ error: "Track not found" });
  }
  res.json({ track: track.toPublicJSON() });
});

router.get("/:id/acoustic-profile", async (req, res) => {
  const track = await Track.findById(req.params.id);
  if (!track) {
    return res.status(404).json({ error: "Track not found" });
  }
  const json = track.toPublicJSON();
  res.json({
    trackId: json.id,
    title: json.title,
    artist: json.artist,
    acoustic: json.acoustic,
    timeline: json.timeline || [],
  });
});

router.post("/", requireAuth, requireRole("admin"), async (req, res) => {
  const { title, artist, durationSeconds, audioAssetUrl, acoustic, timeline } = req.body || {};
  if (!title || !artist || !durationSeconds || !acoustic?.bpm || !acoustic?.camelotKey) {
    return res.status(400).json({
      error: "title, artist, durationSeconds, and acoustic.bpm + acoustic.camelotKey are required",
    });
  }
  const validation = validateAcousticProfile(acoustic);
  if (!validation.ok) {
    return res.status(400).json({ error: validation.errors.join("; ") });
  }
  const track = await Track.create({
    title,
    artist,
    durationSeconds,
    audioAssetUrl: audioAssetUrl || "",
    acoustic: {
      bpm: validation.bpm,
      camelotKey: validation.camelotKey,
      energy: acoustic.energy ?? 0.5,
      valence: acoustic.valence ?? 0.5,
    },
    timeline: Array.isArray(timeline) ? timeline : [],
  });
  res.status(201).json({ track: track.toPublicJSON() });
});

export default router;