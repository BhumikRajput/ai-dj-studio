import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { api, ApiError } from "../api/client.js";
import { initialLoungeLiveState, loungeLiveReducer } from "../context/loungeReducer.js";
import { loungeRoleForUser } from "../loungeRoles.js";
import { shuffleTracks } from "../utils/shuffleTracks.js";
import { useLoungeSocket } from "./useLoungeSocket.js";

export function useLoungeRoom({ user, tracks, loadDashboard, setError }) {
  const [lounge, setLounge] = useState(null);
  const [liveRoom, setLiveRoom] = useState(false);
  const [inviteCodeInput, setInviteCodeInput] = useState("");
  const [live, dispatch] = useReducer(loungeLiveReducer, initialLoungeLiveState);
  const chatListRef = useRef(null);
  const scrollChatAfterSendRef = useRef(false);
  const socketRef = useRef(null);

  const leaveLoungeView = useCallback((message) => {
    setLiveRoom(false);
    setLounge(null);
    dispatch({ type: "reset", message });
  }, []);

  useEffect(() => {
    if (!user) leaveLoungeView();
  }, [user, leaveLoungeView]);

  useEffect(() => {
    if (!user || lounge) return;
    const code = new URLSearchParams(window.location.search).get("join");
    if (code) setInviteCodeInput(code.toUpperCase());
  }, [user, lounge]);

  useLoungeSocket({
    loungeId: lounge?.id,
    liveRoom,
    loadDashboard,
    leaveLoungeView,
    socketRef,
    dispatch,
    setLounge,
  });

  useEffect(() => {
    const list = chatListRef.current;
    if (!list) return;
    const scrollChatListToBottom = () => {
      list.scrollTop = list.scrollHeight;
    };
    if (scrollChatAfterSendRef.current) {
      scrollChatListToBottom();
      scrollChatAfterSendRef.current = false;
      return;
    }
    const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 120;
    if (nearBottom) scrollChatListToBottom();
  }, [live.chatMessages]);

  const setChatDraft = useCallback((draft) => {
    dispatch({ type: "set_chat_draft", draft });
  }, []);

  const typingTimerRef = useRef(null);

  const notifyChatTyping = useCallback(
    (typing) => {
      if (!lounge?.id || !liveRoom) return;
      socketRef.current?.emit("lounge:chat.typing", { loungeId: lounge.id, typing });
    },
    [lounge?.id, liveRoom]
  );

  const onChatDraftChange = useCallback(
    (draft) => {
      setChatDraft(draft);
      if (!draft.trim()) {
        notifyChatTyping(false);
        return;
      }
      notifyChatTyping(true);
      clearTimeout(typingTimerRef.current);
      typingTimerRef.current = setTimeout(() => notifyChatTyping(false), 2500);
    },
    [setChatDraft, notifyChatTyping]
  );

  function reactToChatMessage(messageId, emoji) {
    if (!lounge?.id) return;
    socketRef.current?.emit("lounge:chat.react", { loungeId: lounge.id, messageId, emoji });
  }

  async function createLounge() {
    setError("");
    if (!tracks.length) {
      setError("No tracks in the catalog — run just reset-db or log in as admin to upload audio.");
      return;
    }
    const shuffled = shuffleTracks(tracks);
    const startingTrackId = shuffled[0]?.id;
    try {
      const res = await api.createLounge({
        vibeProfile: "High-Energy EDM",
        startingTrackId,
        queueTrackIds: shuffled.map((t) => t.id),
      });
      setLounge(res.lounge);
      setLiveRoom(true);
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  }

  async function joinSomeoneElsesLounge(e) {
    e?.preventDefault();
    setError("");
    const code = inviteCodeInput.trim();
    if (!code) {
      setError("Enter an invite code");
      return;
    }
    try {
      const res = await api.joinByInviteCode(code);
      setLounge(res.lounge);
      setLiveRoom(true);
      setInviteCodeInput("");
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  }

  const rejoinLounge = useCallback(
    async (id) => {
      setError("");
      try {
        const res = await api.joinLounge(id);
        setLounge(res.lounge);
        setLiveRoom(true);
      } catch (err) {
        setError(err.message);
      }
    },
    [setError]
  );

  async function leaveLoungeSession() {
    if (!lounge?.id) return;
    setError("");
    const loungeId = lounge.id;
    const hostLeavingView =
      lounge?.hostUserId && user?.id && lounge.hostUserId === user.id;
    try {
      if (!hostLeavingView) {
        await api.leaveLounge(loungeId);
      }
      leaveLoungeView(
        hostLeavingView
          ? "Left the lounge view. The room is still live — reopen it from Your lounges."
          : "You left the lounge."
      );
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  }

  function sendChatMessage(e) {
    e.preventDefault();
    const body = live.chatDraft.trim();
    if (!body || !lounge?.id || !liveRoom) return;
    scrollChatAfterSendRef.current = true;
    socketRef.current?.emit("lounge:chat.send", { loungeId: lounge.id, body });
    setChatDraft("");
  }

  async function endLoungeSession() {
    if (!lounge?.id) return;
    const ok = window.confirm(
      "End this lounge for everyone? All participants will be disconnected and the room cannot be rejoined live."
    );
    if (!ok) return;
    setError("");
    try {
      await api.endLounge(lounge.id);
      leaveLoungeView("You ended the lounge. Everyone has been disconnected.");
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  }

  function voteTrack(trackId) {
    socketRef.current?.emit("lounge:queue.vote", { loungeId: lounge.id, trackId });
  }

  function submitSoundclash(trackId) {
    if (!trackId || !lounge?.id) return;
    socketRef.current?.emit("lounge:soundclash.submit", { loungeId: lounge.id, trackId });
    dispatch({ type: "set_socket_msg", message: "Track suggested for Soundclash" });
  }

  function openSoundclashBattle() {
    socketRef.current?.emit("lounge:soundclash.open", { loungeId: lounge.id });
  }

  function voteSoundclash(candidateTrackId) {
    socketRef.current?.emit("lounge:soundclash.vote", {
      loungeId: lounge.id,
      candidateTrackId,
    });
  }

  function resolveSoundclashOnly() {
    socketRef.current?.emit("lounge:soundclash.resolve", { loungeId: lounge.id });
  }

  function playSoundclashWinner(winningTrackId) {
    socketRef.current?.emit("lounge:soundclash.play_winner", {
      loungeId: lounge.id,
      winningTrackId: winningTrackId || undefined,
    });
  }

  const nowPlayingId = live.queueLive?.nowPlayingTrackId ?? lounge?.currentTrackId;
  const nextUp = live.queueLive?.nextUp ?? [];

  async function runAiSegue(apply) {
    setError("");
    try {
      const res = await api.requestSegue(lounge.id, {
        apply,
        currentTrackId: nowPlayingId,
        candidateTrackIds: nextUp.map((row) => row.trackId),
        currentSentimentScore: live.roomSentiment.rollingScore,
      });
      dispatch({ type: "set_dj_banter", text: res.transitionScript });
      if (apply && res.selectedTrackId) {
        dispatch({ type: "patch_queue_now_playing", trackId: res.selectedTrackId });
      }
    } catch (err) {
      let msg = err.message;
      const catalog = err instanceof ApiError ? err.body?.compatibleInCatalog : null;
      if (catalog?.length) {
        msg += ` Works from catalog: ${catalog.map((t) => `${t.title} (${t.camelotKey})`).join(", ")}.`;
      }
      setError(msg);
    }
  }

  const hostDisconnected = live.queueLive?.hostDisconnected;
  const loungeRole = lounge && user?.id ? loungeRoleForUser(lounge, user.id) : null;
  const isHostish =
    loungeRole === "host" || loungeRole === "co_dj" || user?.role === "admin";
  const isLoungeCreator = lounge?.hostUserId && user?.id && lounge.hostUserId === user.id;

  async function setCoHost(userId, promote) {
    if (!lounge?.id) return;
    setError("");
    try {
      const res = promote
        ? await api.addCoHost(lounge.id, userId)
        : await api.removeCoHost(lounge.id, userId);
      setLounge(res.lounge);
    } catch (err) {
      setError(err.message);
    }
  }

  async function setRoomLock(locked) {
    if (!lounge?.id) return;
    setError("");
    try {
      const res = await api.setLoungeLock(lounge.id, locked);
      setLounge(res.lounge);
    } catch (err) {
      setError(err.message);
    }
  }

  async function setParticipantMute(userId, muted) {
    if (!lounge?.id) return;
    setError("");
    try {
      const res = await api.setParticipantMute(lounge.id, userId, muted);
      setLounge(res.lounge);
    } catch (err) {
      setError(err.message);
    }
  }

  async function removeParticipant(userId) {
    if (!lounge?.id) return;
    setError("");
    try {
      const res = await api.removeParticipant(lounge.id, userId);
      setLounge(res.lounge);
    } catch (err) {
      setError(err.message);
    }
  }

  async function transferHostTo(userId) {
    if (!lounge?.id) return;
    setError("");
    try {
      const res = await api.transferHost(lounge.id, userId);
      setLounge(res.lounge);
    } catch (err) {
      setError(err.message);
    }
  }

  const chatMuted =
    Boolean(user?.id) &&
    (lounge?.mutedUserIds || []).includes(user.id);

  return {
    lounge,
    setLounge,
    setLiveRoom,
    queueLive: live.queueLive,
    presence: live.presence,
    djBanter: live.djBanter,
    socketMsg: live.socketMsg,
    liveRoom,
    inviteCodeInput,
    setInviteCodeInput,
    chatMessages: live.chatMessages,
    chatDraft: live.chatDraft,
    setChatDraft,
    onChatDraftChange,
    chatTypingUsers: live.chatTypingUsers,
    connectionRttMs: live.connectionRttMs,
    reactToChatMessage,
    roomSentiment: live.roomSentiment,
    soundclash: live.soundclash,
    playbackLive: live.playbackLive,
    chatListRef,
    socketRef,
    createLounge,
    joinSomeoneElsesLounge,
    rejoinLounge,
    leaveLoungeSession,
    sendChatMessage,
    endLoungeSession,
    voteTrack,
    submitSoundclash,
    openSoundclashBattle,
    voteSoundclash,
    resolveSoundclashOnly,
    playSoundclashWinner,
    nowPlayingId,
    nextUp,
    runAiSegue,
    hostDisconnected,
    loungeRole,
    isHostish,
    isLoungeCreator,
    setCoHost,
    setRoomLock,
    setParticipantMute,
    removeParticipant,
    transferHostTo,
    chatMuted,
  };
}
