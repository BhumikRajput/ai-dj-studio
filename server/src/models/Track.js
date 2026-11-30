import mongoose from "mongoose";

const timelineEntrySchema = new mongoose.Schema(
  {
    ts: { type: Number, required: true },
    type: { type: String, enum: ["sample_credit", "trivia", "glossary"], required: true },
    text: { type: String, required: true },
  },
  { _id: false }
);

const trackSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    artist: { type: String, required: true, trim: true },
    durationSeconds: { type: Number, required: true, min: 1 },
    audioAssetUrl: { type: String, default: "" },
    acoustic: {
      bpm: { type: Number, required: true, min: 1 },
      camelotKey: { type: String, required: true, trim: true },
      energy: { type: Number, required: true, min: 0, max: 1 },
      valence: { type: Number, required: true, min: 0, max: 1 },
    },
    timeline: { type: [timelineEntrySchema], default: [] },
  },
  { timestamps: true }
);

trackSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    title: this.title,
    artist: this.artist,
    durationSeconds: this.durationSeconds,
    audioAssetUrl: this.audioAssetUrl,
    acoustic: this.acoustic,
    timeline: this.timeline,
  };
};

export const Track = mongoose.model("Track", trackSchema);