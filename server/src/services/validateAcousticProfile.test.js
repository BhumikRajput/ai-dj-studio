import test from "node:test";
import assert from "node:assert/strict";
import { validateAcousticProfile } from "./validateAcousticProfile.js";

test("accepts valid acoustic profile", () => {
  const v = validateAcousticProfile({ bpm: 128, camelotKey: "8A", energy: 0.5, valence: 0.6 });
  assert.equal(v.ok, true);
  assert.equal(v.camelotKey, "8A");
});

test("rejects invalid BPM and key", () => {
  const v = validateAcousticProfile({ bpm: -1, camelotKey: "13Z", energy: 2 });
  assert.equal(v.ok, false);
  assert.ok(v.errors.length >= 2);
});