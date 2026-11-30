import mongoose from "mongoose";
import { QueueEvent } from "../models/QueueEvent.js";
import { logLoungeEvent } from "../utils/logger.js";

function toObjectId(id) {
  if (!id) return null;
  try {
    return new mongoose.Types.ObjectId(String(id));
  } catch {
    return null;
  }
}

export async function appendQueueEvent({ loungeId, userId = null, type, payload = {} }) {
  const lid = toObjectId(loungeId);
  if (!lid) return null;
  const doc = await QueueEvent.create({
    loungeId: lid,
    userId: toObjectId(userId),
    type,
    payload,
    ts: new Date(),
  });
  logLoungeEvent(loungeId, type, { userId: userId ? String(userId) : null });
  return doc;
}

export async function tallyQueueEventsForLounge(loungeId) {
  const lid = toObjectId(loungeId);
  if (!lid) return {};
  const rows = await QueueEvent.aggregate([
    { $match: { loungeId: lid } },
    { $group: { _id: "$type", count: { $sum: 1 } } },
  ]);
  const out = {};
  for (const r of rows) out[r._id] = r.count;
  return out;
}