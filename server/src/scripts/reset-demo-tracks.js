/**
 * Replaces the entire tracks catalog in MongoDB with seedTracks (includes bundled MP3 URLs).
 * Run against Atlas when refreshing demo audio: npm run seed:reset-tracks
 */
import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDb } from "../config/db.js";
import { resolveMongoUri } from "../config/resolveMongoUri.js";
import { Track } from "../models/Track.js";
import { seedTracks } from "../data/seedTracks.js";

dotenv.config();

async function main() {
  const uri = resolveMongoUri();
  await connectDb(uri);
  const deleted = await Track.deleteMany({});
  await Track.insertMany(seedTracks);
  console.log(
    `Track catalog reset: removed ${deleted.deletedCount} document(s), inserted ${seedTracks.length} demo track(s).`
  );
  await mongoose.connection.close();
  process.exit(0);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});