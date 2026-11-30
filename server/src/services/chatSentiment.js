// Wraps vader-sentiment; maps compound score to 0..1 for the room mood bar.
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const vader = require("vader-sentiment");

const analyzer = vader.SentimentIntensityAnalyzer;

const POSITIVE_COMPOUND = 0.05;
const NEGATIVE_COMPOUND = -0.05;

export function analyzeChatSentiment(body) {
  const text = String(body ?? "").trim();
  if (!text) {
    return {
      bucket: "neutral",
      compound: 0,
      score01: 0.5,
      pos: 0,
      neu: 1,
      neg: 0,
    };
  }

  const { neg, neu, pos, compound } = analyzer.polarity_scores(text);

  let bucket = "neutral";
  if (compound >= POSITIVE_COMPOUND) bucket = "positive";
  else if (compound <= NEGATIVE_COMPOUND) bucket = "negative";

  const score01 = Math.max(0, Math.min(1, (compound + 1) / 2));

  return { bucket, compound, score01, pos, neu, neg };
}

export function bucketChatSentiment(body) {
  return analyzeChatSentiment(body).bucket;
}