import mongoose from "mongoose";

const chatMessageSchema = new mongoose.Schema(
  {
    loungeId: { type: mongoose.Schema.Types.ObjectId, ref: "DjLounge", required: true, index: true },
    messageId: { type: String, required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    displayName: { type: String, default: "Guest" },
    body: { type: String, required: true },
    sentimentBucket: {
      type: String,
      enum: ["positive", "neutral", "negative"],
      default: "neutral",
    },
    sentimentScore01: { type: Number, default: 0.5 },
    reactions: { type: Map, of: [mongoose.Schema.Types.ObjectId], default: {} },
    msgType: {
      type: String,
      enum: ["chat", "ai_answer", "system", "dj_announcement"],
      default: "chat",
    },
    tsSeconds: { type: Number, required: true },
  },
  { timestamps: true }
);

chatMessageSchema.index({ loungeId: 1, messageId: 1 }, { unique: true });
chatMessageSchema.index({ loungeId: 1, createdAt: -1 });

export const ChatMessage = mongoose.model("ChatMessage", chatMessageSchema);