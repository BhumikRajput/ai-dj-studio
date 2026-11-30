import { flushSessionStatsPersist } from "./sessionStatsSync.js";
import { DjLounge } from "../models/DjLounge.js";
import { tallyQueueEventsForLounge } from "./queueEvents.js";

const TIMELINE_CAP = 48;

function mergeSentimentTimelines(a = [], b = []) {
  const byTs = new Map();
  for (const p of [...a, ...b]) {
    if (!p?.ts) continue;
    byTs.set(p.ts, { ts: p.ts, rollingScore: Number(p.rollingScore) });
  }
  return [...byTs.values()]
    .sort((x, y) => x.ts.localeCompare(y.ts))
    .slice(-TIMELINE_CAP);
}

export function mergeSessionStatsSources(runtime, draft) {
  if (!runtime && !draft) return null;
  if (!runtime) return draftToRuntimeShape(draft);
  if (!draft) return runtime;
  return {
    peakParticipantCount: Math.max(
      runtime.peakParticipantCount ?? 0,
      draft.peakConcurrentParticipants ?? 0
    ),
    soundclashBattleCount: Math.max(
      runtime.soundclashBattleCount ?? 0,
      draft.soundclashBattleCount ?? 0
    ),
    aiDjQuestionCount: Math.max(runtime.aiDjQuestionCount ?? 0, draft.aiDjQuestionCount ?? 0),
    sentimentTimeline: mergeSentimentTimelines(
      runtime.sentimentTimeline,
      draft.sentimentTimeline
    ),
  };
}

export function draftToRuntimeShape(draft) {
  if (!draft) return null;
  return {
    peakParticipantCount: draft.peakConcurrentParticipants ?? 0,
    soundclashBattleCount: draft.soundclashBattleCount ?? 0,
    aiDjQuestionCount: draft.aiDjQuestionCount ?? 0,
    sentimentTimeline: draft.sentimentTimeline ? [...draft.sentimentTimeline] : [],
  };
}

export function buildSessionAnalytics(lounge, runtime, eventTallies = null) {
  const merged = mergeSessionStatsSources(runtime, lounge.sessionStatsDraft);
  const started = lounge.createdAt ? new Date(lounge.createdAt).getTime() : null;
  const ended = lounge.endedAt ? new Date(lounge.endedAt).getTime() : Date.now();
  const durationSeconds =
    started != null ? Math.max(0, Math.round((ended - started) / 1000)) : null;

  const tallies = eventTallies || {};
  const battlesFromLog = tallies.battleResolved ?? 0;
  const soundclashBattleCount = Math.max(merged?.soundclashBattleCount ?? 0, battlesFromLog);

  const analytics = {
    durationSeconds,
    peakConcurrentParticipants: merged?.peakParticipantCount ?? 0,
    soundclashBattleCount,
    aiDjQuestionCount: merged?.aiDjQuestionCount ?? 0,
    sentimentTimeline: merged?.sentimentTimeline
      ? merged.sentimentTimeline.map((p) => ({ ...p }))
      : [],
    eventLogCounts: tallies,
    computedAt: new Date().toISOString(),
  };

  if (eventTallies) {
    analytics.reconciledWithEventLog =
      soundclashBattleCount >= battlesFromLog && analytics.aiDjQuestionCount >= 0;
  }

  return analytics;
}

export async function finalizeLoungeSessionAnalytics(lounge, runtime) {
  if (runtime?.rollingSentiment?.sampleSize > 0) {
    runtime.recordSentimentTimelineSample(runtime.rollingSentiment, { force: true });
  }
  await flushSessionStatsPersist(lounge._id.toString(), runtime);
  const eventTallies = await tallyQueueEventsForLounge(lounge._id);
  const analytics = buildSessionAnalytics(lounge, runtime, eventTallies);
  await DjLounge.updateOne(
    { _id: lounge._id },
    { $set: { sessionAnalytics: analytics }, $unset: { sessionStatsDraft: "" } }
  );
  lounge.sessionAnalytics = analytics;
  delete lounge.sessionStatsDraft;
  return analytics;
}

export function buildSessionAnalyticsFromLoungeOnly(lounge) {
  return buildSessionAnalytics(lounge, null);
}