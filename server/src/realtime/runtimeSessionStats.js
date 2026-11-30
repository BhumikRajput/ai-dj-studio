import { scheduleSessionStatsPersist } from "../services/sessionStatsSync.js";

const SENTIMENT_SAMPLE_INTERVAL_MS = 60_000;
const SENTIMENT_TIMELINE_MAX = 48;

export function recordSoundclashBattleResolved(rt) {
  rt.soundclashBattleCount += 1;
  scheduleSessionStatsPersist(rt.loungeId, rt);
}

export function recordAiQuestion(rt) {
  rt.aiDjQuestionCount += 1;
  scheduleSessionStatsPersist(rt.loungeId, rt);
}

export function recordSentimentTimelineSample(rt, rolling, { force = false } = {}) {
  if (!rolling || rolling.sampleSize < 1) return;
  const now = Date.now();
  if (
    !force &&
    rt.sentimentTimeline.length > 0 &&
    now - rt._lastSentimentSampleAtMs < SENTIMENT_SAMPLE_INTERVAL_MS
  ) {
    return;
  }
  rt._lastSentimentSampleAtMs = now;
  rt.sentimentTimeline.push({
    ts: new Date(now).toISOString(),
    rollingScore: Number(rolling.rollingScore),
  });
  if (rt.sentimentTimeline.length > SENTIMENT_TIMELINE_MAX) {
    rt.sentimentTimeline.shift();
  }
  scheduleSessionStatsPersist(rt.loungeId, rt);
}

export function toSessionStatsDraft(rt) {
  return {
    peakConcurrentParticipants: rt.peakParticipantCount,
    soundclashBattleCount: rt.soundclashBattleCount,
    aiDjQuestionCount: rt.aiDjQuestionCount,
    sentimentTimeline: rt.sentimentTimeline.map((p) => ({ ...p })),
    syncedAt: new Date().toISOString(),
  };
}

export function restoreSessionStatsDraft(rt, draft) {
  if (!draft) return;
  rt.peakParticipantCount = Math.max(
    rt.peakParticipantCount,
    Number(draft.peakConcurrentParticipants) || 0
  );
  rt.soundclashBattleCount = Math.max(
    rt.soundclashBattleCount,
    Number(draft.soundclashBattleCount) || 0
  );
  rt.aiDjQuestionCount = Math.max(rt.aiDjQuestionCount, Number(draft.aiDjQuestionCount) || 0);
  const merged = [...(draft.sentimentTimeline || []), ...rt.sentimentTimeline];
  merged.sort((a, b) => String(a.ts).localeCompare(String(b.ts)));
  const seen = new Set();
  rt.sentimentTimeline = [];
  for (const p of merged) {
    if (!p?.ts || seen.has(p.ts)) continue;
    seen.add(p.ts);
    rt.sentimentTimeline.push({
      ts: p.ts,
      rollingScore: Number(p.rollingScore),
    });
  }
  if (rt.sentimentTimeline.length > SENTIMENT_TIMELINE_MAX) {
    rt.sentimentTimeline = rt.sentimentTimeline.slice(-SENTIMENT_TIMELINE_MAX);
  }
  const last = rt.sentimentTimeline[rt.sentimentTimeline.length - 1];
  if (last?.ts) {
    rt._lastSentimentSampleAtMs = Date.parse(last.ts) || 0;
  }
}

export function noteParticipantPeak(rt) {
  const prevPeak = rt.peakParticipantCount;
  rt.peakParticipantCount = Math.max(rt.peakParticipantCount, rt.participants.size);
  if (rt.peakParticipantCount > prevPeak) {
    scheduleSessionStatsPersist(rt.loungeId, rt);
  }
}