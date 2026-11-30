import { Track } from "../models/Track.js";
import { seedTracks } from "./seedTracks.js";

export async function ensureSeedTracks() {
  const count = await Track.countDocuments();
  if (count > 0) {
    return { seeded: false, count };
  }
  await Track.insertMany(seedTracks);
  return { seeded: true, count: seedTracks.length };
}