// Clients treat the server clock as source of truth for seek/play state.

export function emptyPlaybackState() {
  return {
    status: "stopped",
    offsetSeconds: 0,
    anchorServerMs: null,
    revision: 0,
  };
}

export function playbackPositionAt(pb, atMs = Date.now()) {
  if (pb.status === "playing" && pb.anchorServerMs != null) {
    // offset at anchor + elapsed wall time since we hit play
    return pb.offsetSeconds + (atMs - pb.anchorServerMs) / 1000;
  }
  return pb.offsetSeconds;
}

export function toPlaybackSnapshot(rt, atMs = Date.now()) {
  const pb = rt.playback;
  return {
    status: pb.status,
    revision: pb.revision,
    trackId: rt.nowPlayingTrackId,
    offsetSeconds: pb.offsetSeconds,
    anchorServerMs: pb.anchorServerMs,
    positionSeconds: playbackPositionAt(pb, atMs),
    serverNowMs: atMs,
  };
}

export function startPlayback(rt, atMs = Date.now()) {
  if (!rt.nowPlayingTrackId) {
    return { ok: false, error: "No track is queued for playback" };
  }
  const pb = rt.playback;
  pb.status = "playing";
  pb.offsetSeconds = 0;
  pb.anchorServerMs = atMs;
  pb.revision += 1;
  return { ok: true };
}

export function pausePlayback(rt, atMs = Date.now()) {
  const pb = rt.playback;
  if (pb.status !== "playing") {
    return { ok: false, error: "Playback is not running" };
  }
  pb.offsetSeconds = playbackPositionAt(pb, atMs);
  pb.status = "paused";
  pb.anchorServerMs = null;
  pb.revision += 1;
  return { ok: true };
}

export function resumePlayback(rt, atMs = Date.now()) {
  const pb = rt.playback;
  if (pb.status !== "paused") {
    return { ok: false, error: "Playback is not paused" };
  }
  pb.status = "playing";
  pb.anchorServerMs = atMs;
  pb.revision += 1;
  return { ok: true };
}

export function bumpPlaybackForTrackChange(rt, atMs = Date.now()) {
  const pb = rt.playback;
  if (pb.status === "playing") {
    pb.offsetSeconds = 0;
    pb.anchorServerMs = atMs;
    pb.revision += 1;
  }
}