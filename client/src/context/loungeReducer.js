export const defaultSentiment = {
  rollingScore: 0.5,
  windowSeconds: 120,
  sampleSize: 0,
};

// Socket-driven lounge UI state (queue, chat, playback snapshots from server).

export const initialLoungeLiveState = {
  queueLive: null,
  presence: { participantCount: 0, participants: [] },
  djBanter: "",
  socketMsg: "",
  chatMessages: [],
  chatDraft: "",
  chatTypingUsers: [],
  connectionRttMs: null,
  roomSentiment: defaultSentiment,
  soundclash: null,
  playbackLive: null,
};

export function loungeLiveReducer(state, action) {
  switch (action.type) {
    case "reset":
      return { ...initialLoungeLiveState, socketMsg: action.message ?? "" };
    case "set_socket_msg":
      return { ...state, socketMsg: action.message };
    case "set_chat_draft":
      return { ...state, chatDraft: action.draft };
    case "set_dj_banter":
      return { ...state, djBanter: action.text };
    case "patch_queue_now_playing":
      return state.queueLive
        ? { ...state, queueLive: { ...state.queueLive, nowPlayingTrackId: action.trackId } }
        : state;
    case "apply_lounge_state": {
      const p = action.payload;
      return {
        ...state,
        ...(p.queue != null ? { queueLive: p.queue } : {}),
        ...(p.presence != null ? { presence: p.presence } : {}),
        ...(p.chat?.messages != null ? { chatMessages: p.chat.messages } : {}),
        ...(p.sentiment != null ? { roomSentiment: p.sentiment } : {}),
        ...(p.soundclash != null ? { soundclash: p.soundclash } : {}),
        ...(p.playback != null ? { playbackLive: p.playback } : {}),
        socketMsg: "Synced full lounge state",
      };
    }
    case "sentiment":
      return action.sentiment?.rollingScore != null
        ? { ...state, roomSentiment: action.sentiment }
        : state;
    case "chat_message":
      if (!action.message?.messageId) return state;
      if (state.chatMessages.some((m) => m.messageId === action.message.messageId)) return state;
      return { ...state, chatMessages: [...state.chatMessages, action.message].slice(-100) };
    case "chat_reaction": {
      const msg = action.message;
      if (!msg?.messageId) return state;
      return {
        ...state,
        chatMessages: state.chatMessages.map((m) =>
          m.messageId === msg.messageId ? { ...m, reactions: msg.reactions || {} } : m
        ),
      };
    }
    case "chat_typing":
      return { ...state, chatTypingUsers: action.typingUsers || [] };
    case "connection_rtt":
      return action.rttMs != null ? { ...state, connectionRttMs: action.rttMs } : state;
    case "queue_update": {
      const next = { ...state };
      if (action.queue) {
        next.queueLive = action.queue;
        next.socketMsg = `Queue updated (${action.reason || "sync"})`;
      }
      if (action.playback) next.playbackLive = action.playback;
      return next;
    }
    case "playback_update":
      return action.playback ? { ...state, playbackLive: action.playback } : state;
    case "soundclash_update":
      return action.soundclash != null ? { ...state, soundclash: action.soundclash } : state;
    case "presence_count":
      return action.participantCount != null
        ? {
            ...state,
            presence: { ...state.presence, participantCount: action.participantCount },
          }
        : state;
    case "presence_sync":
      return action.presence
        ? { ...state, presence: action.presence }
        : state;
    default:
      return state;
  }
}
