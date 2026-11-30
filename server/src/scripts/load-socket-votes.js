// Usage: node src/scripts/load-socket-votes.js <loungeId> <token> [trackId]
import { io } from "socket.io-client";

const [loungeId, token, trackId = ""] = process.argv.slice(2);
if (!loungeId || !token) {
  console.error("Usage: node src/scripts/load-socket-votes.js <loungeId> <accessToken> [trackId]");
  process.exit(1);
}

const origin = process.env.API_ORIGIN || "http://localhost:4000";
const clients = 8;
const sockets = [];

async function main() {
  const started = Date.now();
  let updates = 0;

  for (let i = 0; i < clients; i += 1) {
    const socket = io(origin, { auth: { token } });
    sockets.push(socket);
    socket.on("connect", () => socket.emit("lounge:join", { loungeId }));
    socket.on("lounge.queue.update", () => {
      updates += 1;
    });
  }

  await new Promise((r) => setTimeout(r, 1500));

  const voteAt = Date.now();
  for (const socket of sockets) {
    if (trackId) {
      socket.emit("lounge:queue.vote", { loungeId, trackId });
    }
  }

  await new Promise((r) => setTimeout(r, 2000));

  const driftMs = Date.now() - voteAt;
  console.log(
    JSON.stringify({
      clients,
      queueUpdatesSeen: updates,
      elapsedMs: Date.now() - started,
      note: "Rough sync window after votes; run on your network for real numbers.",
      approximateBroadcastWindowMs: driftMs,
    })
  );

  for (const socket of sockets) {
    socket.emit("lounge:leave", { loungeId });
    socket.disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});