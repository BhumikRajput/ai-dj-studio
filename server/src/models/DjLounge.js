import mongoose from "mongoose";

const loungeSettingsSchema = new mongoose.Schema(
  {
    maxParticipants: { type: Number, default: 50 },
    aiVerbosity: { type: String, enum: ["low", "medium", "high"], default: "medium" },
    bpmTolerancePct: { type: Number, default: 8 },
    soundclashEnabled: { type: Boolean, default: true },
  },
  { _id: false }
);

const soundclashSubmissionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    trackId: { type: mongoose.Schema.Types.ObjectId, ref: "Track", required: true },
    submittedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const soundclashSchema = new mongoose.Schema(
  {
    active: { type: Boolean, default: false },
    battleId: { type: String, default: null },
    candidates: [{ type: mongoose.Schema.Types.ObjectId, ref: "Track" }],
    votes: { type: Map, of: String, default: {} },
    closesAt: { type: Date, default: null },
    submissions: { type: [soundclashSubmissionSchema], default: [] },
  },
  { _id: false }
);

const djLoungeSchema = new mongoose.Schema(
  {
    hostUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    inviteCode: { type: String, required: true, unique: true, uppercase: true },
    vibeProfile: { type: String, default: "High-Energy EDM" },
    queue: [{ type: mongoose.Schema.Types.ObjectId, ref: "Track" }],
    currentTrackId: { type: mongoose.Schema.Types.ObjectId, ref: "Track", default: null },
    soundclash: { type: soundclashSchema, default: () => ({}) },
    status: { type: String, enum: ["scheduled", "live", "ended"], default: "live" },
    participantIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    coHostUserIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      default: [],
    },
    roomLocked: { type: Boolean, default: false },
    mutedUserIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      default: [],
    },
    settings: { type: loungeSettingsSchema, default: () => ({}) },
    endedAt: { type: Date, default: null },
    sessionStatsDraft: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    sessionAnalytics: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  { timestamps: true }
);

djLoungeSchema.methods.toPublicJSON = function toPublicJSON() {
  const clientOrigin = (process.env.CLIENT_ORIGIN || "http://localhost:5173").replace(/\/$/, "");
  return {
    id: this._id.toString(),
    hostUserId: this.hostUserId?.toString(),
    inviteCode: this.inviteCode,
    inviteLink: `${clientOrigin}/?join=${encodeURIComponent(this.inviteCode)}`,
    vibeProfile: this.vibeProfile,
    queue: this.queue.map((id) => id.toString()),
    currentTrackId: this.currentTrackId ? this.currentTrackId.toString() : null,
    soundclash: {
      active: this.soundclash.active,
      battleId: this.soundclash.battleId || null,
      candidates: (this.soundclash.candidates || []).map((id) => id.toString()),
      votes: Object.fromEntries(this.soundclash.votes || []),
      voteCounts: tallyPublicVoteCounts(this.soundclash),
      closesAt: this.soundclash.closesAt ? this.soundclash.closesAt.toISOString() : null,
      submissions: (this.soundclash.submissions || []).map((s) => ({
        userId: s.userId.toString(),
        trackId: s.trackId.toString(),
        submittedAt: s.submittedAt,
      })),
    },
    status: this.status,
    participantIds: this.participantIds.map((id) => id.toString()),
    coHostUserIds: (this.coHostUserIds || []).map((id) => id.toString()),
    roomLocked: Boolean(this.roomLocked),
    mutedUserIds: (this.mutedUserIds || []).map((id) => id.toString()),
    settings: this.settings,
    createdAt: this.createdAt,
    endedAt: this.endedAt,
    sessionAnalytics: this.sessionAnalytics || null,
  };
};

function tallyPublicVoteCounts(sc) {
  const candidates = new Set((sc.candidates || []).map((id) => id.toString()));
  const counts = {};
  for (const id of candidates) counts[id] = 0;
  for (const trackId of sc.votes?.values?.() || []) {
    const tid = trackId?.toString?.() ?? String(trackId);
    if (candidates.has(tid)) counts[tid] = (counts[tid] || 0) + 1;
  }
  return counts;
}

export function generateInviteCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

export const DjLounge = mongoose.model("DjLounge", djLoungeSchema);