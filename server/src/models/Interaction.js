import mongoose from "mongoose";

const interactionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    trackId: { type: mongoose.Schema.Types.ObjectId, ref: "Track", required: true, index: true },
    loungeId: { type: mongoose.Schema.Types.ObjectId, ref: "DjLounge", required: true },
    playedSeconds: { type: Number, default: 0, min: 0 },
    completed: { type: Boolean, default: false },
    liked: { type: Boolean, default: false },
    coListenedWith: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true }
);

interactionSchema.index({ userId: 1, createdAt: -1 });

export const Interaction = mongoose.model("Interaction", interactionSchema);