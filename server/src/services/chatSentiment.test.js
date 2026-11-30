import test from "node:test";
import assert from "node:assert/strict";
import { analyzeChatSentiment, bucketChatSentiment } from "./chatSentiment.js";

test("VADER buckets clearly positive chat", () => {
  const r = analyzeChatSentiment("This drop is amazing, love it!!!");
  assert.equal(r.bucket, "positive");
  assert.ok(r.compound > 0.05);
});

test("VADER buckets clearly negative chat", () => {
  const r = analyzeChatSentiment("This is awful and boring, hate it");
  assert.equal(r.bucket, "negative");
  assert.ok(r.compound < -0.05);
});

test("plain factual line is neutral", () => {
  assert.equal(bucketChatSentiment("what track is this"), "neutral");
});

test("score01 maps compound into 0..1", () => {
  const r = analyzeChatSentiment("great");
  assert.ok(r.score01 >= 0 && r.score01 <= 1);
});