/**
 * Drops the entire MongoDB database in MONGODB_URI and re-seeds demo tracks + platform admin.
 * Requires RESET_DB_CONFIRM=yes or pass --yes
 */
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDb } from "../config/db.js";
import { resolveMongoUri } from "../config/resolveMongoUri.js";
import { seedTracks } from "../data/seedTracks.js";
import { User } from "../models/User.js";

dotenv.config();

const DEFAULT_ADMIN_EMAIL = "admin@aidjstudio.dev";
const DEFAULT_ADMIN_DISPLAY_NAME = "Platform Admin";
const DEFAULT_ADMIN_PASSWORD = "AdminStudio!2026";

function confirmed() {
  return process.env.RESET_DB_CONFIRM === "yes" || process.argv.includes("--yes");
}

async function seedAdminUser() {
  const email = (process.env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).toLowerCase().trim();
  const displayName = (process.env.ADMIN_DISPLAY_NAME || DEFAULT_ADMIN_DISPLAY_NAME).trim();
  const password = process.env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD;
  if (password.length < 8) {
    throw new Error("ADMIN_PASSWORD must be at least 8 characters");
  }
  const passwordHash = await bcrypt.hash(password, 10);
  await User.create({ email, displayName, passwordHash, role: "admin" });
  console.log(`Created admin user: ${email}`);
  if (!process.env.ADMIN_PASSWORD) {
    console.log(`Default admin password (override with ADMIN_PASSWORD): ${DEFAULT_ADMIN_PASSWORD}`);
  }
}

async function main() {
  if (!confirmed()) {
    console.error(
      "Refusing to wipe the database. Set RESET_DB_CONFIRM=yes or pass --yes\n" +
        "Example: RESET_DB_CONFIRM=yes npm run seed:reset-db"
    );
    process.exit(1);
  }

  const uri = resolveMongoUri();
  await connectDb(uri);
  const dbName = mongoose.connection.db.databaseName;

  await mongoose.connection.dropDatabase();
  console.log(`Dropped database "${dbName}".`);

  await mongoose.connection.collection("tracks").insertMany(seedTracks);
  console.log(`Inserted ${seedTracks.length} demo track(s).`);

  await seedAdminUser();

  await mongoose.connection.close();
  console.log("Done. Re-register normal users; log in as admin for acoustic uploads.");
  process.exit(0);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});