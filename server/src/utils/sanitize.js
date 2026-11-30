// Basic chat hardening before we store/broadcast messages.
export function sanitizeChatBody(raw, maxLen = 500) {
  return String(raw ?? "")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    .replace(/<[^>]+>/g, "")
    .trim()
    .slice(0, maxLen);
}

export const ALLOWED_CHAT_REACTIONS = new Set(["👍", "🔥", "😂", "❤️", "🎵", "👏"]);

export function normalizeReactionEmoji(emoji) {
  const e = String(emoji || "").trim();
  return ALLOWED_CHAT_REACTIONS.has(e) ? e : null;
}