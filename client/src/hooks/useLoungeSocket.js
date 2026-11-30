// One socket per open lounge; maps server events into loungeReducer actions.

import { useEffect } from "react";
import { io } from "socket.io-client";
import { getToken } from "../api/client.js";
import { API_ORIGIN } from "../config/apiOrigin.js";

export function useLoungeSocket({
  loungeId,
  liveRoom,
  loadDashboard,
  leaveLoungeView,
  socketRef,
  dispatch,
  setLounge,
}) {
  useEffect(() => {
    if (!loungeId || !liveRoom) return undefined;
    const token = getToken();
    const socket = io(API_ORIGIN, { auth: { token } });
    socketRef.current = socket;

    const measureRtt = () => {
      if (!loungeId) return;
      const clientSentAt = Date.now();
      socket.emit("lounge.sync.ping", { loungeId, clientSentAt });
      const onPong = (envelope) => {
        const p = envelope.payload || envelope;
        if (p?.clientSentAt !== clientSentAt) return;
        dispatch({ type: "connection_rtt", rttMs: Date.now() - clientSentAt });
        socket.off("lounge.sync.pong", onPong);
      };
      socket.on("lounge.sync.pong", onPong);
    };

    socket.on("connect", () => {
      socket.emit("lounge:join", { loungeId });
      dispatch({ type: "set_socket_msg", message: "Connected to live lounge" });
      measureRtt();
    });

    const rttTimer = setInterval(measureRtt, 15000);

    socket.on("lounge.state", (envelope) => {
      const p = envelope.payload || envelope;
      if (p.lounge) setLounge(p.lounge);
      dispatch({ type: "apply_lounge_state", payload: p });
    });

    socket.on("lounge.sentiment.score", (envelope) => {
      dispatch({ type: "sentiment", sentiment: envelope.payload });
    });

    socket.on("lounge.chat.message", (envelope) => {
      dispatch({ type: "chat_message", message: envelope.payload });
    });

    socket.on("lounge.chat.reaction", (envelope) => {
      dispatch({ type: "chat_reaction", message: envelope.payload });
    });

    socket.on("lounge.chat.typing", (envelope) => {
      const typingUsers = envelope.payload?.typingUsers || [];
      dispatch({ type: "chat_typing", typingUsers });
    });

    socket.on("lounge.lounge.update", (envelope) => {
      const next = envelope.payload?.lounge;
      if (next) setLounge(next);
    });

    socket.on("lounge.moderation.update", (envelope) => {
      const pl = envelope.payload || {};
      if (pl.lounge) setLounge(pl.lounge);
      if (pl.presence) dispatch({ type: "presence_sync", presence: pl.presence });
    });

    socket.on("lounge.kicked", (envelope) => {
      const msg =
        envelope.payload?.message || "A host removed you from this lounge.";
      leaveLoungeView(msg);
      loadDashboard().catch(() => {});
    });

    socket.on("lounge.queue.update", (envelope) => {
      dispatch({
        type: "queue_update",
        queue: envelope.payload?.queue,
        playback: envelope.payload?.playback,
        reason: envelope.payload?.reason,
      });
    });

    socket.on("lounge.playback.update", (envelope) => {
      dispatch({ type: "playback_update", playback: envelope.payload?.playback });
    });

    socket.on("lounge.presence.update", (envelope) => {
      const pl = envelope.payload;
      dispatch({ type: "presence_count", participantCount: pl?.participantCount });
    });

    socket.on("lounge.ai.dj_announcement", (envelope) => {
      const text = envelope.payload?.text;
      if (text) dispatch({ type: "set_dj_banter", text });
    });

    socket.on("lounge.soundclash.open", (envelope) => {
      if (envelope.payload?.candidateTrackIds) {
        dispatch({ type: "set_socket_msg", message: "Soundclash battle is live — vote for your pick" });
      }
    });

    socket.on("lounge.soundclash.update", (envelope) => {
      const snap = envelope.payload;
      if (snap) dispatch({ type: "soundclash_update", soundclash: snap });
    });

    socket.on("lounge.soundclash.resolved", (envelope) => {
      if (envelope.payload?.winningTrackId) {
        dispatch({ type: "set_socket_msg", message: "Soundclash resolved — winner queued at the top" });
      }
    });

    socket.on("lounge.ended", (envelope) => {
      const msg =
        envelope.payload?.message || "This lounge was ended. You have been disconnected.";
      leaveLoungeView(msg);
      loadDashboard().catch(() => {});
    });

    socket.on("error", (payload) => {
      const msg = payload?.message || payload?.payload?.message || "Socket error";
      dispatch({ type: "set_socket_msg", message: msg });
    });

    return () => {
      clearInterval(rttTimer);
      socket.emit("lounge:leave", { loungeId });
      socket.disconnect();
      socketRef.current = null;
    };
  }, [loungeId, liveRoom, loadDashboard, leaveLoungeView, socketRef, dispatch, setLounge]);
}
