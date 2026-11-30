// One DB row per mp3 in server/assets/audio
export const seedTracks = [
  {
    title: "Neon Pulse",
    artist: "Studio Demo",
    durationSeconds: 373,
    audioAssetUrl: "/media/neon-pulse.mp3",
    acoustic: { bpm: 124, camelotKey: "8A", energy: 0.82, valence: 0.7 },
    timeline: [
      { ts: 12, type: "sample_credit", text: "SoundHelix Song 1 — neon-pulse.mp3 in assets/audio." },
      { ts: 90, type: "trivia", text: "Anchor track for harmonic segue tests (8A)." },
    ],
  },
  {
    title: "Midnight Drive",
    artist: "Studio Demo",
    durationSeconds: 426,
    audioAssetUrl: "/media/midnight-drive.mp3",
    acoustic: { bpm: 126, camelotKey: "9A", energy: 0.75, valence: 0.6 },
    timeline: [
      { ts: 40, type: "trivia", text: "midnight-drive.mp3 — adjacent Camelot key to Neon Pulse (8A → 9A)." },
    ],
  },
  {
    title: "Low Tide",
    artist: "Studio Demo",
    durationSeconds: 344,
    audioAssetUrl: "/media/low-tide.mp3",
    acoustic: { bpm: 62, camelotKey: "8B", energy: 0.35, valence: 0.45 },
    timeline: [
      { ts: 0, type: "glossary", text: "low-tide.mp3 — half-time BPM pair to 124 via ×0.5 rule." },
    ],
  },
  {
    title: "Amber Circuit",
    artist: "Studio Demo",
    durationSeconds: 303,
    audioAssetUrl: "/media/amber-circuit.mp3",
    acoustic: { bpm: 125, camelotKey: "8B", energy: 0.7, valence: 0.65 },
    timeline: [
      {
        ts: 30,
        type: "trivia",
        text: "amber-circuit.mp3 — relative major/minor with Neon Pulse (8A → 8B).",
      },
    ],
  },
  {
    title: "Velvet Static",
    artist: "Studio Demo",
    durationSeconds: 354,
    audioAssetUrl: "/media/velvet-static.mp3",
    acoustic: { bpm: 128, camelotKey: "10A", energy: 0.68, valence: 0.62 },
    timeline: [
      {
        ts: 20,
        type: "sample_credit",
        text: "SoundHelix Song 5 — velvet-static.mp3; extends the 9A → 10A segue chain.",
      },
    ],
  },
  {
    title: "Chrome Horizon",
    artist: "Studio Demo",
    durationSeconds: 280,
    audioAssetUrl: "/media/chrome-horizon.mp3",
    acoustic: { bpm: 127, camelotKey: "10B", energy: 0.72, valence: 0.58 },
    timeline: [
      {
        ts: 15,
        type: "trivia",
        text: "chrome-horizon.mp3 — relative key pair with Velvet Static (10A → 10B).",
      },
    ],
  },
  {
    title: "Deep Ember",
    artist: "Studio Demo",
    durationSeconds: 421,
    audioAssetUrl: "/media/deep-ember.mp3",
    acoustic: { bpm: 122, camelotKey: "7A", energy: 0.55, valence: 0.5 },
    timeline: [
      {
        ts: 8,
        type: "glossary",
        text: "deep-ember.mp3 — chill curve option; valid from Neon Pulse (8A → 7A adjacent).",
      },
    ],
  },
  {
    title: "Solar Drift",
    artist: "Studio Demo",
    durationSeconds: 325,
    audioAssetUrl: "/media/solar-drift.mp3",
    acoustic: { bpm: 130, camelotKey: "11A", energy: 0.88, valence: 0.72 },
    timeline: [
      {
        ts: 45,
        type: "trivia",
        text: "solar-drift.mp3 — high-energy cap on the wheel after 10A segues.",
      },
    ],
  },
];

// mp3 filenames we expect on disk
export const bundledAudioFilenames = seedTracks.map((t) => {
  const slug = t.audioAssetUrl.replace(/^\/media\//, "");
  return slug;
});