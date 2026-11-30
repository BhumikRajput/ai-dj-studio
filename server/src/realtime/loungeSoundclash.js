import { spliceWinnerAsNext } from "./loungeQueue.js";

export function emptySoundclashState(enabled = true) {
  return {
    enabled,
    submissions: [],
    active: false,
    battleId: null,
    candidateTrackIds: [],
    votesByUser: new Map(),
    closesAt: null,
    openedWhileTrackId: null,
  };
}

export function hydrateSoundclashFromDoc(lounge) {
  const dbSc = lounge.soundclash || {};
  return {
    enabled: lounge.settings?.soundclashEnabled !== false,
    submissions: (dbSc.submissions || []).map((s) => ({
      userId: s.userId.toString(),
      trackId: s.trackId.toString(),
      submittedAt: s.submittedAt ? new Date(s.submittedAt).getTime() : Date.now(),
    })),
    active: Boolean(dbSc.active),
    battleId: dbSc.battleId || null,
    candidateTrackIds: (dbSc.candidates || []).map((id) => id.toString()),
    votesByUser: new Map(
      Object.entries(
        dbSc.votes instanceof Map ? Object.fromEntries(dbSc.votes) : dbSc.votes || {}
      )
    ),
    closesAt: dbSc.closesAt ? new Date(dbSc.closesAt).getTime() : null,
    openedWhileTrackId: null,
  };
}

export function toSoundclashSnapshot(sc) {
  const voteCounts = {};
  for (const tid of sc.candidateTrackIds) voteCounts[tid] = 0;
  for (const votedTrack of sc.votesByUser.values()) {
    if (voteCounts[votedTrack] != null) voteCounts[votedTrack] += 1;
  }
  return {
    enabled: sc.enabled,
    active: sc.active,
    battleId: sc.battleId,
    candidates: [...sc.candidateTrackIds],
    votes: Object.fromEntries(sc.votesByUser),
    voteCounts,
    closesAt: sc.closesAt,
    openedWhileTrackId: sc.openedWhileTrackId,
    submissions: sc.submissions.map((s) => ({ ...s })),
  };
}

export function toPersistedSoundclash(sc) {
  return {
    active: sc.active,
    battleId: sc.battleId,
    candidates: sc.candidateTrackIds,
    votes: Object.fromEntries(sc.votesByUser),
    closesAt: sc.closesAt ? new Date(sc.closesAt) : null,
    submissions: sc.submissions.map((s) => ({
      userId: s.userId,
      trackId: s.trackId,
      submittedAt: s.submittedAt ? new Date(s.submittedAt) : new Date(),
    })),
  };
}

function submissionTally(sc) {
  const tally = new Map();
  for (const s of sc.submissions) {
    tally.set(s.trackId, (tally.get(s.trackId) || 0) + 1);
  }
  return [...tally.entries()].sort((a, b) => b[1] - a[1]);
}

function pickTopCandidates(sc, max = 2) {
  const ranked = submissionTally(sc);
  return ranked.map(([trackId]) => trackId).slice(0, max);
}

export function submitSoundclashTrack(rt, trackId, userId) {
  const sc = rt.soundclash;
  if (!sc.enabled) {
    return { ok: false, error: "Soundclash is disabled in this lounge" };
  }
  if (!rt.mutationsAllowed()) {
    return { ok: false, error: "Queue mutations frozen — host disconnected" };
  }
  if (sc.active) {
    return { ok: false, error: "A Soundclash battle is already in progress" };
  }
  const tid = String(trackId);
  const uid = String(userId);
  if (rt.nowPlayingTrackId === tid) {
    return { ok: false, error: "Track is currently playing" };
  }
  const existingIdx = sc.submissions.findIndex((s) => s.userId === uid);
  const row = { userId: uid, trackId: tid, submittedAt: Date.now() };
  if (existingIdx >= 0) {
    sc.submissions[existingIdx] = row;
  } else {
    sc.submissions.push(row);
  }
  return { ok: true, reason: "soundclash_submit" };
}

export function openSoundclash(rt, battleId, { closesAt = null, candidateTrackIds = null } = {}) {
  const sc = rt.soundclash;
  if (!sc.enabled) {
    return { ok: false, error: "Soundclash is disabled in this lounge" };
  }
  if (!rt.mutationsAllowed()) {
    return { ok: false, error: "Queue mutations frozen — host disconnected" };
  }
  if (sc.active) {
    return { ok: false, error: "Soundclash battle already open" };
  }
  let candidates = candidateTrackIds?.map(String) ?? pickTopCandidates(sc, 4);
  candidates = [...new Set(candidates)].filter(Boolean);
  if (candidates.length < 2) {
    return {
      ok: false,
      error: "Need at least two suggested tracks before opening a battle",
    };
  }
  if (candidates.length > 4) candidates = candidates.slice(0, 4);

  sc.active = true;
  sc.battleId = String(battleId);
  sc.candidateTrackIds = candidates;
  sc.votesByUser = new Map();
  sc.closesAt = closesAt ?? null;
  sc.openedWhileTrackId = rt.nowPlayingTrackId;
  return {
    ok: true,
    reason: "soundclash_open",
    battleId: sc.battleId,
    candidateTrackIds: candidates,
    closesAt: sc.closesAt,
  };
}

export function voteSoundclash(rt, candidateTrackId, userId) {
  const sc = rt.soundclash;
  if (!sc.active) {
    return { ok: false, error: "No active Soundclash battle" };
  }
  if (!rt.mutationsAllowed()) {
    return { ok: false, error: "Queue mutations frozen — host disconnected" };
  }
  const tid = String(candidateTrackId);
  if (!sc.candidateTrackIds.includes(tid)) {
    return { ok: false, error: "Track is not a Soundclash candidate" };
  }
  sc.votesByUser.set(String(userId), tid);
  return { ok: true, reason: "soundclash_vote" };
}

function tallyBattleVotes(sc) {
  const counts = Object.fromEntries(sc.candidateTrackIds.map((id) => [id, 0]));
  for (const voted of sc.votesByUser.values()) {
    if (counts[voted] != null) counts[voted] += 1;
  }
  return counts;
}

function winnerFromTally(sc, forcedWinnerTrackId = null) {
  if (forcedWinnerTrackId) {
    const w = String(forcedWinnerTrackId);
    if (!sc.candidateTrackIds.includes(w)) {
      return { ok: false, error: "Winner must be one of the battle candidates" };
    }
    return { ok: true, winnerTrackId: w, tie: false, forced: true };
  }
  const counts = tallyBattleVotes(sc);
  const entries = Object.entries(counts);
  if (entries.length === 0) {
    return { ok: false, error: "No candidates in battle" };
  }
  entries.sort((a, b) => b[1] - a[1]);
  const topVote = entries[0][1];
  const leaders = entries.filter(([, c]) => c === topVote);
  if (leaders.length > 1) {
    return { ok: false, tie: true, tallies: counts, leaders: leaders.map(([id]) => id) };
  }
  return {
    ok: true,
    winnerTrackId: entries[0][0],
    voteCount: topVote,
    tie: false,
    tallies: counts,
  };
}

function resetSoundclashCycle(sc) {
  sc.active = false;
  sc.battleId = null;
  sc.candidateTrackIds = [];
  sc.votesByUser = new Map();
  sc.closesAt = null;
  sc.openedWhileTrackId = null;
  sc.submissions = [];
}

export function resolveSoundclash(rt, forcedWinnerTrackId = null) {
  const sc = rt.soundclash;
  if (!sc.active) {
    return { ok: false, error: "No active Soundclash battle" };
  }
  if (!rt.mutationsAllowed() && !forcedWinnerTrackId) {
    return { ok: false, error: "Queue mutations frozen — host disconnected" };
  }
  const pick = winnerFromTally(sc, forcedWinnerTrackId);
  if (!pick.ok) return pick;

  spliceWinnerAsNext(rt, pick.winnerTrackId);
  const battleId = sc.battleId;
  resetSoundclashCycle(sc);

  return {
    ok: true,
    reason: "battle",
    battleId,
    winningTrackId: pick.winnerTrackId,
    voteCount: pick.voteCount ?? 0,
    tieBroken: Boolean(pick.forced),
    tallies: pick.tallies,
  };
}

export function hasActiveSoundclash(rt) {
  return Boolean(rt.soundclash.active);
}