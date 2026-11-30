import { wrapEvent } from "./loungeRuntime.js";
import { loungeRoom } from "./socketLounge.js";

// Disconnect every socket the user has open in this lounge (multi-tab safe).
export function kickUserFromLounge(io, loungeId, userId, reason = "removed_by_host") {
  if (!io) return;
  const uid = String(userId);
  const lid = String(loungeId);
  for (const socket of io.sockets.sockets.values()) {
    if (socket.data.user?._id?.toString() !== uid) continue;
    if (!socket.data.joinedLounges?.has(lid)) continue;
    socket.emit(
      "lounge.kicked",
      wrapEvent("lounge.kicked", lid, { reason, message: "A host removed you from this lounge." })
    );
    socket.leave(loungeRoom(lid));
    socket.data.joinedLounges.delete(lid);
  }
}