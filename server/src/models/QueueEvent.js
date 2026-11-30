import mongoose from "mongoose";

const queueEventSchema = new mongoose.Schema(
  {
    loungeId: { type: mongoose.Schema.Types.ObjectId, ref: "DjLounge", required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    type: {
      type: String,
      enum: ["vote", "segue", "battleResolved", "chat", "sentimentTick", "soundclashVote"],
      required: true,
    },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    ts: { type: Date, default: Date.now, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

queueEventSchema.index({ loungeId: 1, type: 1 });

export const QueueEvent = mongoose.model("QueueEvent", queueEventSchema);