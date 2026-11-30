/**
 * Drops the unused `queueevents` collection left over from the old per-action event log.
 * Safe to run anytime; no-op if the collection does not exist.
 *
 * Usage: npm run db:drop-legacy-queue-events
 */
import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDb } from "../config/db.js";
import { resolveMongoUri } from "../config/resolveMongoUri.js";

dotenv.config();

async function main() {
  const uri = resolveMongoUri();
  await connectDb(uri);
  const collections = await mongoose.connection.db.listCollections().toArray();
  const has = collections.some((c) => c.name === "queueevents");
  if (!has) {
    console.log("No queueevents collection — nothing to do.");
  } else {
    await mongoose.connection.db.dropCollection("queueevents");
    console.log("Dropped queueevents collection.");
  }
  await mongoose.connection.close();
  process.exit(0);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});