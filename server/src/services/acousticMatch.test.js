import test from "node:test";
import assert from "node:assert/strict";
import {
  isValidSegue,
  rankSegueCandidates,
  camelotRelation,
  bpmDeltaPct,
} from "./acousticMatch.js";

const neon = { id: "neon", acoustic: { bpm: 124, camelotKey: "8A", energy: 0.8, valence: 0.7 } };
const drive = { id: "drive", acoustic: { bpm: 126, camelotKey: "9A", energy: 0.75, valence: 0.6 } };
const lowTide = { id: "low", acoustic: { bpm: 62, camelotKey: "8B", energy: 0.35, valence: 0.45 } };
const clash = { id: "clash", acoustic: { bpm: 150, camelotKey: "3A", energy: 0.9, valence: 0.5 } };
const eightB = { id: "8b", acoustic: { bpm: 125, camelotKey: "8B", energy: 0.7, valence: 0.55 } };

test("8A → 9A with close BPM is a valid segue", () => {
  assert.equal(isValidSegue(neon, drive), true);
});

test("incompatible key/BPM is rejected", () => {
  assert.equal(isValidSegue(neon, clash), false);
});

test("half-time BPM pair is valid", () => {
  assert.equal(isValidSegue(neon, lowTide), true);
});

test("relative major/minor same number is valid", () => {
  assert.equal(isValidSegue(neon, eightB), true);
  assert.equal(camelotRelation("8A", "8B"), "relative");
});

test("rank prefers adjacent key over relative when sentiment neutral", () => {
  const ranked = rankSegueCandidates(neon, [lowTide, drive, eightB], 0);
  assert.equal(ranked[0].track.id, "drive");
});

const fixtures = [
  { from: neon, to: drive, expect: true },
  { from: neon, to: lowTide, expect: true },
  { from: neon, to: eightB, expect: true },
  { from: neon, to: clash, expect: false },
  { from: drive, to: neon, expect: true },
  { from: drive, to: clash, expect: false },
  { from: lowTide, to: neon, expect: true },
  { from: eightB, to: neon, expect: true },
];

for (let i = 0; i < 12; i += 1) {
  const f = fixtures[i % fixtures.length];
  test(`rule matrix case ${i + 1}: ${f.from.id} → ${f.to.id}`, () => {
    assert.equal(isValidSegue(f.from, f.to), f.expect);
  });
}

test("20 simulated segue picks are 100% rule-compliant", () => {
  const candidates = [drive, lowTide, eightB];
  for (let i = 0; i < 20; i += 1) {
    const trend = (i % 10) / 10 - 0.5;
    const ranked = rankSegueCandidates(neon, candidates, trend);
    assert.ok(ranked.length > 0);
    assert.equal(isValidSegue(neon, ranked[0].track), true);
  }
});

test("bpmDeltaPct is within tolerance for valid segues", () => {
  const d = bpmDeltaPct(124, 126);
  assert.ok(d < 8);
  assert.equal(isValidSegue(neon, drive), true);
});