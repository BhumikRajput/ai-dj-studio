import test from "node:test";
import assert from "node:assert/strict";
import { LoungeRuntime } from "./loungeRuntime.js";

function rt() {
  return new LoungeRuntime("lg1", {
    hostUserId: "host1",
    nowPlayingTrackId: "t1",
    nextUp: [
      { trackId: "t2", position: 1000, voteCount: 0, addedByUserId: null },
      { trackId: "t3", position: 2000, voteCount: 0, addedByUserId: null },
    ],
  });
}

test("concurrent upvotes keep deterministic order", async () => {
  const lounge = rt();
  await Promise.all([
    lounge.runExclusive(() => lounge.upvote("t2")),
    lounge.runExclusive(() => lounge.upvote("t3")),
    lounge.runExclusive(() => lounge.upvote("t3")),
  ]);
  const order = lounge.sortedNextUp().map((e) => e.trackId);
  assert.deepEqual(order, ["t3", "t2"]);
});

test("chat reaction toggles per user", () => {
  const lounge = rt();
  lounge.addChatMessage({ messageId: "m1", userId: "u1", displayName: "A", body: "hi" });
  const on = lounge.toggleChatReaction("m1", "👍", "u2");
  assert.equal(on.ok, true);
  assert.deepEqual(on.message.reactions["👍"], ["u2"]);
  const off = lounge.toggleChatReaction("m1", "👍", "u2");
  assert.equal(off.ok, true);
  assert.equal(off.message.reactions["👍"], undefined);
});

test("upvote re-sorts Next Up by vote count", async () => {
  const lounge = rt();
  await lounge.runExclusive(() => {
    lounge.upvote("t3");
    lounge.upvote("t3");
    lounge.upvote("t2");
  });
  const order = lounge.sortedNextUp().map((e) => e.trackId);
  assert.deepEqual(order, ["t3", "t2"]);
});

test("mutations blocked when host disconnected", () => {
  const lounge = rt();
  lounge.setHostConnected(false);
  assert.equal(lounge.mutationsAllowed(), false);
  const vote = lounge.upvote("t2");
  assert.equal(vote.ok, false);
});

test("enqueue rejects duplicate", () => {
  const lounge = rt();
  const r = lounge.enqueueTrack("t2", "u1");
  assert.equal(r.ok, false);
});

test("applySegue moves track to now playing", () => {
  const lounge = rt();
  lounge.applySegue("t2");
  assert.equal(lounge.nowPlayingTrackId, "t2");
  assert.equal(lounge.nextUp.length, 1);
  assert.equal(lounge.nextUp[0].trackId, "t3");
});

test("curation score tie-breaks equal votes", () => {
  const lounge = rt();
  lounge.nextUp[0].curationScore = 0.2;
  lounge.nextUp[1].curationScore = 0.9;
  const order = lounge.sortedNextUp().map((e) => e.trackId);
  assert.deepEqual(order, ["t3", "t2"]);
});

test("soundclash picks top two submissions and resolves winner", () => {
  const lounge = rt();
  lounge.submitSoundclashTrack("t2", "u1");
  lounge.submitSoundclashTrack("t2", "u2");
  lounge.submitSoundclashTrack("t3", "u3");
  const open = lounge.openSoundclash("b1", { closesAt: Date.now() + 60_000 });
  assert.equal(open.ok, true);
  assert.deepEqual(open.candidateTrackIds, ["t2", "t3"]);

  lounge.voteSoundclash("t2", "u1");
  lounge.voteSoundclash("t2", "u3");
  lounge.voteSoundclash("t3", "u4");

  const resolved = lounge.resolveSoundclash();
  assert.equal(resolved.ok, true);
  assert.equal(resolved.winningTrackId, "t2");
  assert.equal(lounge.hasActiveSoundclash(), false);
  const order = lounge.sortedNextUp().map((e) => e.trackId);
  assert.equal(order[0], "t2");
});

test("soundclash tie needs forced winner", () => {
  const lounge = rt();
  lounge.submitSoundclashTrack("t2", "u1");
  lounge.submitSoundclashTrack("t3", "u2");
  lounge.openSoundclash("b2", { closesAt: Date.now() + 60_000 });
  lounge.voteSoundclash("t2", "u1");
  lounge.voteSoundclash("t3", "u3");
  const tie = lounge.resolveSoundclash();
  assert.equal(tie.tie, true);
  const forced = lounge.resolveSoundclash("t3");
  assert.equal(forced.ok, true);
  assert.equal(forced.winningTrackId, "t3");
});

test("rolling sentiment reacts to chat burst", () => {
  const lounge = rt();
  const t = Math.floor(Date.now() / 1000);
  lounge.addChatMessage({
    messageId: "1",
    userId: "u",
    displayName: "A",
    body: "ok",
    sentimentBucket: "neutral",
    sentimentScore01: 0.5,
    tsSeconds: t,
  });
  const neutral = lounge.recomputeRollingSentiment().rollingScore;
  lounge.addChatMessage({
    messageId: "2",
    userId: "u",
    displayName: "A",
    body: "love this!!!",
    sentimentBucket: "positive",
    sentimentScore01: 0.95,
    tsSeconds: t,
  });
  const hyped = lounge.recomputeRollingSentiment().rollingScore;
  assert.ok(hyped > neutral);
});