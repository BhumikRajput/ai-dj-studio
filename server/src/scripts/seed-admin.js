import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDb } from "../config/db.js";
import { resolveMongoUri } from "../config/resolveMongoUri.js";
import { User } from "../models/User.js";

dotenv.config();

const DEFAULT_EMAIL = "admin@aidjstudio.dev";
const DEFAULT_DISPLAY_NAME = "Platform Admin";
const DEFAULT_PASSWORD = "AdminStudio!2026";

function adminConfig() {
  return {
    email: (process.env.ADMIN_EMAIL || DEFAULT_EMAIL).toLowerCase().trim(),
    displayName: (process.env.ADMIN_DISPLAY_NAME || DEFAULT_DISPLAY_NAME).trim(),
    password: process.env.ADMIN_PASSWORD || DEFAULT_PASSWORD,
  };
}

async function main() {
  const { email, displayName, password } = adminConfig();
  if (password.length < 8) {
    throw new Error("ADMIN_PASSWORD must be at least 8 characters");
  }

  await connectDb(resolveMongoUri());
  const passwordHash = await bcrypt.hash(password, 10);

  const existing = await User.findOne({ email });
  if (existing) {
    existing.role = "admin";
    existing.displayName = displayName;
    if (process.env.ADMIN_PASSWORD) {
      existing.passwordHash = passwordHash;
    }
    await existing.save();
    console.log(`Updated existing user to admin: ${email}`);
  } else {
    await User.create({ email, displayName, passwordHash, role: "admin" });
    console.log(`Created admin user: ${email}`);
  }

  if (!process.env.ADMIN_PASSWORD) {
    console.log(`Using default dev password (set ADMIN_PASSWORD to override): ${DEFAULT_PASSWORD}`);
  }

  await mongoose.connection.close();
  process.exit(0);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});