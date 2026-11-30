// Spaced integers so we can insert between rows without renumbering everything.
export const POSITION_STEP = 1000;

export function makeEntry(trackId, position, voteCount = 0, addedByUserId = null, curationScore = 0) {
  return {
    trackId: String(trackId),
    position,
    voteCount,
    addedByUserId: addedByUserId ? String(addedByUserId) : null,
    curationScore,
  };
}

// Order: votes first, then AI curation score, then stable position.
export function sortedNextUp(rt) {
  return [...rt.nextUp].sort((a, b) => {
    if (b.voteCount !== a.voteCount) return b.voteCount - a.voteCount;
    const cs = (b.curationScore ?? 0) - (a.curationScore ?? 0);
    if (cs !== 0) return cs;
    return a.position - b.position;
  });
}

export function normalizePositions(rt) {
  const ordered = sortedNextUp(rt);
  ordered.forEach((e, i) => {
    e.position = (i + 1) * POSITION_STEP;
  });
  rt.nextUp = ordered;
}

export function toQueueSnapshot(rt) {
  return {
    nowPlayingTrackId: rt.nowPlayingTrackId,
    nextUp: sortedNextUp(rt).map((e) => ({
      trackId: e.trackId,
      position: e.position,
      voteCount: e.voteCount,
      addedByUserId: e.addedByUserId,
    })),
    hostDisconnected: !rt.hostConnected,
    queueMutationsFrozen: rt.queueMutationsFrozen,
  };
}

// Mongo only stores track ids in play order (no vote metadata on the doc).
export function toPersistedQueue(rt) {
  const ids = [];
  if (rt.nowPlayingTrackId) ids.push(rt.nowPlayingTrackId);
  for (const e of sortedNextUp(rt)) ids.push(e.trackId);
  return ids;
}

export function applyCurationScores(rt, scoreByTrackId) {
  const before = sortedNextUp(rt)
    .map((e) => e.trackId)
    .join(",");
  for (const e of rt.nextUp) {
    e.curationScore = scoreByTrackId.get(e.trackId) ?? 0;
  }
  normalizePositions(rt);
  const after = sortedNextUp(rt)
    .map((e) => e.trackId)
    .join(",");
  return before !== after;
}

export function enqueueTrack(rt, trackId, addedByUserId) {
  if (!rt.mutationsAllowed()) {
    return { ok: false, error: "Queue mutations frozen — host disconnected" };
  }
  const tid = String(trackId);
  if (rt.nextUp.some((e) => e.trackId === tid)) {
    return { ok: false, error: "Track already in Next Up" };
  }
  if (rt.nowPlayingTrackId === tid) {
    return { ok: false, error: "Track is now playing" };
  }
  const maxPos = rt.nextUp.reduce((m, e) => Math.max(m, e.position), 0);
  rt.nextUp.push(makeEntry(tid, maxPos + POSITION_STEP, 0, addedByUserId));
  return { ok: true, reason: "enqueue" };
}

export function upvote(rt, trackId) {
  if (!rt.mutationsAllowed()) {
    return { ok: false, error: "Queue mutations frozen — host disconnected" };
  }
  const tid = String(trackId);
  const entry = rt.nextUp.find((e) => e.trackId === tid);
  if (!entry) {
    return { ok: false, error: "Track not in Next Up" };
  }
  entry.voteCount += 1;
  normalizePositions(rt);
  return { ok: true, reason: "vote" };
}

// After Soundclash: bump winner to the front by giving it top vote count.
export function spliceWinnerAsNext(rt, winnerTrackId) {
  const tid = String(winnerTrackId);
  let entry = rt.nextUp.find((e) => e.trackId === tid);
  if (!entry) {
    const maxPos = rt.nextUp.reduce((m, e) => Math.max(m, e.position), 0);
    entry = makeEntry(tid, maxPos + POSITION_STEP, 0, null);
    rt.nextUp.push(entry);
  }
  const maxVotes = rt.nextUp.reduce((m, e) => Math.max(m, e.voteCount), 0);
  entry.voteCount = maxVotes + 1;
  normalizePositions(rt);
}