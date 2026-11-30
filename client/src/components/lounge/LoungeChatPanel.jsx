import { useAuthContext, useLoungeContext } from "../../context/index.js";
import { Panel } from "../ui.jsx";
import { SENTIMENT_STYLES } from "./sentimentStyles.js";

const REACTIONS = ["👍", "🔥", "❤️", "🎵"];

export function LoungeChatPanel() {
  const { user } = useAuthContext();
  const {
    liveRoom,
    roomSentiment,
    chatMessages,
    chatListRef,
    chatDraft,
    onChatDraftChange,
    sendChatMessage,
    chatMuted,
    lounge,
    chatTypingUsers,
    reactToChatMessage,
  } = useLoungeContext();

  const othersTyping = (chatTypingUsers || []).filter((t) => t.userId !== user?.id);

  return (
    <Panel className="bento-room-chat w-full min-w-0 p-0">
      <div className="shrink-0 border-b border-white/5 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold text-white">Room chat</h2>
            <p className="text-xs leading-snug text-slate-400">Mood reorders the queue and AI segues</p>
          </div>
          {liveRoom && roomSentiment && (
            <div
              className="shrink-0 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-right"
              title={`${roomSentiment.sampleSize} messages in last ${roomSentiment.windowSeconds}s`}
            >
              <p className="text-[0.7rem] uppercase tracking-wide text-slate-400">Room mood</p>
              <p className="font-mono text-sm font-semibold text-violet-300">
                {(roomSentiment.rollingScore * 100).toFixed(0)}%
              </p>
            </div>
          )}
        </div>
      </div>

      {!liveRoom ? (
        <p className="flex flex-1 items-center justify-center p-5 text-sm text-slate-400">
          Connect to the live room to chat.
        </p>
      ) : (
        <>
          <ul
            ref={chatListRef}
            className="chat-scroll panel-scroll min-h-0 flex-1 space-y-4 overflow-x-hidden overflow-y-auto overscroll-contain px-4 py-3 sm:px-5 sm:py-4"
          >
            {chatMessages.length === 0 ? (
              <li className="py-6 text-center text-sm text-slate-400">No messages yet — say hi 👋</li>
            ) : (
              chatMessages.map((m) => {
                const mine = m.userId === user.id;
                return (
                  <li
                    key={m.messageId}
                    className={`chat-msg flex flex-col ${mine ? "items-end" : "items-start"}`}
                  >
                    <div className={`mb-1 flex items-center gap-2 text-xs ${mine ? "flex-row-reverse" : ""}`}>
                      <span className="font-medium text-slate-300">{mine ? "You" : m.displayName}</span>
                      <span
                        className={`inline-flex rounded-full px-1.5 py-px text-[0.7rem] font-medium ring-1 ${
                          SENTIMENT_STYLES[m.sentimentBucket] || SENTIMENT_STYLES.neutral
                        }`}
                      >
                        {m.sentimentBucket}
                      </span>
                    </div>
                    <div
                      className={`max-w-[88%] break-words rounded-2xl px-3.5 py-2.5 text-sm leading-snug ${
                        mine
                          ? "rounded-br-md bg-violet-600/90 text-white"
                          : "rounded-bl-md border border-white/10 bg-white/5 text-slate-100"
                      }`}
                    >
                      {m.body}
                    </div>
                    <MessageReactions message={m} mine={mine} reactToChatMessage={reactToChatMessage} />
                  </li>
                );
              })
            )}
          </ul>

          <p className="h-5 shrink-0 truncate px-5 text-xs text-slate-400" aria-live="polite">
            {othersTyping.length > 0 &&
              `${othersTyping.map((t) => t.displayName).join(", ")} ${
                othersTyping.length === 1 ? "is" : "are"
              } typing…`}
          </p>

          {chatMuted ? (
            <p className="shrink-0 border-t border-white/5 p-4 text-center text-sm text-amber-300">
              You are muted in this lounge and cannot send messages.
            </p>
          ) : (
            <form onSubmit={sendChatMessage} className="flex min-w-0 shrink-0 gap-2 border-t border-white/5 p-3">
              <input
                className="input-field min-w-0 flex-1"
                placeholder={lounge?.roomLocked ? "Message the room… (room locked to new joins)" : "Message the room…"}
                aria-label="Chat message"
                value={chatDraft}
                onChange={(ev) => onChatDraftChange(ev.target.value)}
                maxLength={500}
                autoComplete="off"
              />
              <button type="submit" className="btn-primary shrink-0" disabled={!chatDraft.trim()}>
                Send
              </button>
            </form>
          )}
        </>
      )}
    </Panel>
  );
}

function MessageReactions({ message, mine, reactToChatMessage }) {
  const reactions = message.reactions || {};
  return (
    <div className={`mt-1 flex min-h-7 flex-wrap items-center gap-1 ${mine ? "justify-end" : ""}`}>
      {REACTIONS.map((emoji) => {
        const count = reactions[emoji]?.length || 0;
        if (count === 0) return null;
        return (
          <button
            key={emoji}
            type="button"
            className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-slate-100 transition hover:bg-white/20"
            onClick={() => reactToChatMessage(message.messageId, emoji)}
            aria-label={`${emoji} ${count} — toggle reaction`}
          >
            {emoji} {count}
          </button>
        );
      })}
      <span className="reaction-picker flex gap-0.5">
        {REACTIONS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            className="rounded-md px-1.5 py-0.5 text-sm opacity-70 transition hover:bg-white/10 hover:opacity-100"
            title={`React ${emoji}`}
            aria-label={`React ${emoji}`}
            onClick={() => reactToChatMessage(message.messageId, emoji)}
          >
            {emoji}
          </button>
        ))}
      </span>
    </div>
  );
}
