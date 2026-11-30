import test from "node:test";
import assert from "node:assert/strict";
import { buildSessionAnalytics, mergeSessionStatsSources } from "./sessionAnalytics.js";

test("buildSessionAnalytics from runtime counters", () => {
  const lounge = {
    createdAt: new Date("2026-01-01T10:00:00Z"),
    endedAt: new Date("2026-01-01T10:30:00Z"),
  };
  const runtime = {
    peakParticipantCount: 7,
    soundclashBattleCount: 2,
    aiDjQuestionCount: 1,
    sentimentTimeline: [{ ts: "2026-01-01T10:20:00.000Z", rollingScore: 0.42 }],
  };

  const stats = buildSessionAnalytics(lounge, runtime);
  assert.equal(stats.durationSeconds, 30 * 60);
  assert.equal(stats.peakConcurrentParticipants, 7);
  assert.equal(stats.soundclashBattleCount, 2);
  assert.equal(stats.aiDjQuestionCount, 1);
  assert.equal(stats.sentimentTimeline.length, 1);
  assert.equal(stats.sentimentTimeline[0].rollingScore, 0.42);
});

test("buildSessionAnalytics without runtime uses sessionStatsDraft", () => {
  const lounge = {
    createdAt: new Date("2026-01-01T10:00:00Z"),
    endedAt: new Date("2026-01-01T10:05:00Z"),
    sessionStatsDraft: {
      peakConcurrentParticipants: 4,
      soundclashBattleCount: 1,
      aiDjQuestionCount: 0,
      sentimentTimeline: [],
    },
  };
  const stats = buildSessionAnalytics(lounge, null);
  assert.equal(stats.durationSeconds, 5 * 60);
  assert.equal(stats.peakConcurrentParticipants, 4);
  assert.equal(stats.soundclashBattleCount, 1);
});

test("mergeSessionStatsSources takes max counters and merges mood points", () => {
  const merged = mergeSessionStatsSources(
    {
      peakParticipantCount: 3,
      soundclashBattleCount: 1,
      aiDjQuestionCount: 2,
      sentimentTimeline: [{ ts: "2026-01-01T10:01:00.000Z", rollingScore: 0.5 }],
    },
    {
      peakConcurrentParticipants: 9,
      soundclashBattleCount: 0,
      aiDjQuestionCount: 1,
      sentimentTimeline: [{ ts: "2026-01-01T10:02:00.000Z", rollingScore: 0.7 }],
    }
  );
  assert.equal(merged.peakParticipantCount, 9);
  assert.equal(merged.soundclashBattleCount, 1);
  assert.equal(merged.aiDjQuestionCount, 2);
  assert.equal(merged.sentimentTimeline.length, 2);
});