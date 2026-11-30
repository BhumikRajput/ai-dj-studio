import { Track } from "../models/Track.js";
import { seedTracks } from "./seedTracks.js";

export async function mergeSeedTracks() {
  const existing = await Track.find(
    { artist: "Studio Demo" },
    { title: 1, artist: 1 }
  ).lean();
  const have = new Set(existing.map((t) => `${t.title}\0${t.artist}`));

  const missing = seedTracks.filter((t) => !have.has(`${t.title}\0${t.artist}`));
  if (missing.length === 0) {
    return { inserted: 0, total: await Track.countDocuments() };
  }
  await Track.insertMany(missing);
  return { inserted: missing.length, total: await Track.countDocuments() };
}