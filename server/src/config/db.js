import mongoose from "mongoose";

export async function connectDb(uri, options = {}) {
  mongoose.set("strictQuery", true);
  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: options.serverSelectionTimeoutMS ?? 5000,
    });
    console.log("MongoDB connected");
  } catch (err) {
    if (err.name === "MongooseServerSelectionError") {
      throw new Error(
        `Could not reach MongoDB. Check MONGODB_URI in server/.env (Atlas IP allowlist, credentials, and cluster host).`,
        { cause: err }
      );
    }
    throw err;
  }
}