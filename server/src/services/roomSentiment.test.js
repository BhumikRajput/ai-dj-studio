import test from "node:test";
import assert from "node:assert/strict";
import { aggregateRoomSentiment } from "./roomSentiment.js";

test("empty window returns neutral 0.5", () => {
  const r = aggregateRoomSentiment([], { nowSeconds: 1000 });
  assert.equal(r.rollingScore, 0.5);
  assert.equal(r.sampleSize, 0);
});

test("rolling score averages in-window messages", () => {
  const now = 5000;
  const messages = [
    { tsSeconds: now - 10, sentimentScore01: 1 },
    { tsSeconds: now - 20, sentimentScore01: 0 },
    { tsSeconds: now - 200, sentimentScore01: 0 },
  ];
  const r = aggregateRoomSentiment(messages, { nowSeconds: now, windowSeconds: 120 });
  assert.equal(r.sampleSize, 2);
  assert.equal(r.rollingScore, 0.5);
});

test("shift toward positive within one window", () => {
  const now = 10_000;
  const before = aggregateRoomSentiment(
    [{ tsSeconds: now - 30, sentimentScore01: 0.5 }],
    { nowSeconds: now }
  );
  const after = aggregateRoomSentiment(
    [
      { tsSeconds: now - 30, sentimentScore01: 0.5 },
      { tsSeconds: now - 5, sentimentScore01: 0.95 },
      { tsSeconds: now - 3, sentimentScore01: 0.92 },
      { tsSeconds: now - 1, sentimentScore01: 0.9 },
    ],
    { nowSeconds: now }
  );
  assert.ok(after.rollingScore > before.rollingScore);
});