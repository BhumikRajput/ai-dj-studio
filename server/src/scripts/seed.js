import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDb } from "../config/db.js";
import { resolveMongoUri } from "../config/resolveMongoUri.js";
import { ensureSeedTracks } from "../data/ensureSeedTracks.js";

dotenv.config();

async function main() {
  const uri = resolveMongoUri();
  await connectDb(uri);
  const result = await ensureSeedTracks();
  if (result.seeded) {
    console.log(`Seeded ${result.count} demo tracks.`);
  } else {
    console.log(`Tracks collection already has ${result.count} document(s); skipping seed.`);
  }
  await mongoose.connection.close();
  process.exit(0);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});