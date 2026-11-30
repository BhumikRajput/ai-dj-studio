import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDb } from "../config/db.js";
import { resolveMongoUri } from "../config/resolveMongoUri.js";
import { mergeSeedTracks } from "../data/mergeSeedTracks.js";

dotenv.config();

async function main() {
  const uri = resolveMongoUri();
  await connectDb(uri);
  const result = await mergeSeedTracks();
  if (result.inserted > 0) {
    console.log(`Added ${result.inserted} demo track(s). Catalog now has ${result.total} track(s).`);
  } else {
    console.log(`No new demo tracks to add. Catalog has ${result.total} track(s).`);
  }
  await mongoose.connection.close();
  process.exit(0);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});