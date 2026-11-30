import dotenv from "dotenv";
import mongoose from "mongoose";
import http from "http";
import express from "express";
import passport from "passport";
import cors from "cors";
import { configurePassport } from "./config/passport.js";
import { Server } from "socket.io";
import { connectDb } from "./config/db.js";
import { resolveMongoUri } from "./config/resolveMongoUri.js";
import { warnWeakEnv } from "./config/validateEnv.js";
import { mergeSeedTracks } from "./data/mergeSeedTracks.js";
import authRoutes from "./routes/auth.js";
import trackRoutes from "./routes/tracks.js";
import loungeRoutes from "./routes/lounges.js";
import dashboardRoutes from "./routes/dashboard.js";
import { attachSocketHandlers } from "./realtime/socket.js";
import { setRealtimeIo } from "./realtime/broadcast.js";
import { AUDIO_ASSETS_DIR } from "./config/mediaPaths.js";

dotenv.config();
warnWeakEnv();
configurePassport();

const app = express();
// Socket.io needs a plain Node HTTP server on the same port as Express.
const server = http.createServer(app);
const clientOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";

const io = new Server(server, {
  cors: { origin: clientOrigin, credentials: true },
});

app.use(cors({ origin: clientOrigin, credentials: true }));
app.use(express.json());
app.use(passport.initialize());
// Demo tracks live on disk; the client loads them via /media/*.mp3
app.use(
  "/media",
  express.static(AUDIO_ASSETS_DIR, {
    maxAge: "7d",
    setHeaders(res) {
      res.setHeader("Accept-Ranges", "bytes");
    },
  })
);

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "ai-dj-studio-api" });
});

app.use("/api/auth", authRoutes);
app.use("/api/tracks", trackRoutes);
app.use("/api/lounges", loungeRoutes);
app.use("/api/dashboard", dashboardRoutes);

// Broadcast helpers import io through a setter to avoid circular imports.
setRealtimeIo(io);
attachSocketHandlers(io);

const port = Number(process.env.PORT) || 4000;

async function start() {
  const uri = resolveMongoUri();
  await connectDb(uri);
  // Idempotent: only inserts demo rows missing from the catalog.
  const seed = await mergeSeedTracks();
  if (seed.inserted > 0) {
    console.log(`Catalog: inserted ${seed.inserted} demo track(s) (${seed.total} total).`);
  }
  server.listen(port, () => {
    console.log(`API + Socket.io listening on http://localhost:${port}`);
  });
}

start().catch((err) => {
  console.error("Failed to start server:", err.message || err);
  process.exit(1);
});

async function shutdown() {
  await mongoose.connection.close();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);