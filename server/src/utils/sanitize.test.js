import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeChatBody, normalizeReactionEmoji } from "./sanitize.js";

test("sanitizeChatBody strips tags and control chars", () => {
  const out = sanitizeChatBody("hello<script>alert(1)</script> world");
  assert.ok(!out.includes("<"));
  assert.ok(out.includes("hello"));
});

test("normalizeReactionEmoji allows listed emoji", () => {
  assert.equal(normalizeReactionEmoji("👍"), "👍");
  assert.equal(normalizeReactionEmoji("nope"), null);
});