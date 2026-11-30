import mongoose from "mongoose";
import { ChatMessage } from "../models/ChatMessage.js";

function toObjectId(id) {
  if (!id) return null;
  try {
    return new mongoose.Types.ObjectId(String(id));
  } catch {
    return null;
  }
}

function reactionsToPlain(reactions) {
  if (!reactions) return {};
  const out = {};
  if (reactions instanceof Map) {
    for (const [emoji, ids] of reactions.entries()) {
      out[emoji] = (ids || []).map((x) => String(x));
    }
    return out;
  }
  return reactions;
}

function reactionsFromPlain(reactions) {
  const map = new Map();
  if (!reactions || typeof reactions !== "object") return map;
  for (const [emoji, ids] of Object.entries(reactions)) {
    map.set(emoji, (ids || []).map((id) => toObjectId(id)).filter(Boolean));
  }
  return map;
}

export function chatDocToRuntimeMessage(doc) {
  return {
    messageId: doc.messageId,
    userId: doc.userId ? doc.userId.toString() : null,
    displayName: doc.displayName,
    body: doc.body,
    sentimentBucket: doc.sentimentBucket,
    sentimentScore01: doc.sentimentScore01,
    reactions: reactionsToPlain(doc.reactions),
    msgType: doc.msgType || "chat",
    tsSeconds: doc.tsSeconds,
  };
}

export async function loadRecentChatMessages(loungeId, limit = 100) {
  const lid = toObjectId(loungeId);
  if (!lid) return [];
  const rows = await ChatMessage.find({ loungeId: lid })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
  return rows.reverse().map(chatDocToRuntimeMessage);
}

export async function persistChatMessage(message, loungeId) {
  const lid = toObjectId(loungeId);
  if (!lid || !message?.messageId) return;
  const reactions = reactionsFromPlain(message.reactions);
  await ChatMessage.updateOne(
    { loungeId: lid, messageId: message.messageId },
    {
      $set: {
        loungeId: lid,
        messageId: message.messageId,
        userId: toObjectId(message.userId),
        displayName: message.displayName,
        body: message.body,
        sentimentBucket: message.sentimentBucket,
        sentimentScore01: message.sentimentScore01,
        reactions,
        msgType: message.msgType || "chat",
        tsSeconds: message.tsSeconds,
      },
    },
    { upsert: true }
  );
}

export async function persistChatReaction(loungeId, messageId, reactionsPlain) {
  const lid = toObjectId(loungeId);
  if (!lid) return;
  const reactions = reactionsFromPlain(reactionsPlain);
  await ChatMessage.updateOne(
    { loungeId: lid, messageId: String(messageId) },
    { $set: { reactions } }
  );
}