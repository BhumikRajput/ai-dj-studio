import { useCallback, useEffect, useRef, useState } from "react";
import { findTrack } from "../utils/tracks.js";
import {
  DRIFT_SEEK_THRESHOLD_SEC,
  expectedPosition,
  resolveMediaUrl,
  waitForAudioMeta,
} from "../utils/audioPlayback.js";

export function useLoungePlayback({ liveRoom, loungeId, tracks, nowPlayingId, playback, socketRef }) {
  const audioRef = useRef(null);
  const clockOffsetMsRef = useRef(0);
  const lastRevisionRef = useRef(-1);
  const lastTrackIdRef = useRef(null);
  const loadedSrcRef = useRef("");
  const [localStatus, setLocalStatus] = useState("idle");
  const [needsUnlock, setNeedsUnlock] = useState(false);
  const [positionSeconds, setPositionSeconds] = useState(0);
  const [mediaDurationSeconds, setMediaDurationSeconds] = useState(null);

  const measureClockOffset = useCallback(() => {
    const socket = socketRef?.current;
    if (!socket?.connected || !loungeId) return;
    const clientSentAt = Date.now();
    socket.emit("lounge.sync.ping", { loungeId, clientSentAt });
    const onPong = (envelope) => {
      const p = envelope.payload || envelope;
      if (p?.clientSentAt !== clientSentAt) return;
      const rtt = Date.now() - clientSentAt;
      clockOffsetMsRef.current = p.serverReceivedAt + rtt / 2 - Date.now();
      socket.off("lounge.sync.pong", onPong);
    };
    socket.on("lounge.sync.pong", onPong);
  }, [socketRef, loungeId]);

  const stopLocalPlayback = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      try {
        audio.removeAttribute("src");
        audio.load();
      } catch {
        /* ignore */
      }
    }
    loadedSrcRef.current = "";
    lastTrackIdRef.current = null;
    lastRevisionRef.current = -1;
    setLocalStatus("idle");
    setNeedsUnlock(false);
    setPositionSeconds(0);
    setMediaDurationSeconds(null);
  }, []);

  useEffect(() => {
    if (liveRoom && loungeId) return;
    stopLocalPlayback();
  }, [liveRoom, loungeId, stopLocalPlayback]);

  useEffect(() => {
    if (!liveRoom || !loungeId) return undefined;
    measureClockOffset();
    const id = setInterval(measureClockOffset, 15000);
    return () => clearInterval(id);
  }, [liveRoom, loungeId, measureClockOffset]);

  const ensureSrcForTrack = useCallback(
    (trackId) => {
      const audio = audioRef.current;
      if (!audio) return "";
      const track = findTrack(tracks, trackId || nowPlayingId);
      const src = resolveMediaUrl(track?.audioAssetUrl);
      if (!src) return "";
      if (src !== loadedSrcRef.current) {
        audio.src = src;
        loadedSrcRef.current = src;
        lastTrackIdRef.current = trackId || nowPlayingId;
        setMediaDurationSeconds(null);
      }
      return src;
    },
    [tracks, nowPlayingId]
  );

  useEffect(() => {
    if (!liveRoom || !nowPlayingId) return;
    ensureSrcForTrack(nowPlayingId);
  }, [liveRoom, nowPlayingId, ensureSrcForTrack]);

  const primeAudioInUserGesture = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !nowPlayingId) return false;
    const src = ensureSrcForTrack(nowPlayingId);
    if (!src) return false;
    audio.play().then(() => {
      setNeedsUnlock(false);
      setLocalStatus("playing");
    }).catch(() => {
      setNeedsUnlock(true);
      setLocalStatus("blocked");
    });
    return true;
  }, [ensureSrcForTrack, nowPlayingId]);

  const syncAudioToPlayback = useCallback(
    async (playbackSnap, { forceSeek = false } = {}) => {
      const audio = audioRef.current;
      if (!audio || !playbackSnap) return;

      const trackId = playbackSnap.trackId || nowPlayingId;
      ensureSrcForTrack(trackId);
      const src = loadedSrcRef.current;
      if (!src) {
        setNeedsUnlock(false);
        setLocalStatus("no_audio");
        return;
      }

      const trackChanged = trackId && trackId !== lastTrackIdRef.current;
      const revisionChanged = playbackSnap.revision !== lastRevisionRef.current;

      try {
        await waitForAudioMeta(audio);
      } catch {
        setNeedsUnlock(true);
        setLocalStatus("blocked");
        return;
      }

      const target = Math.max(0, expectedPosition(playbackSnap, clockOffsetMsRef.current));

      if (playbackSnap.status === "playing") {
        if (forceSeek || trackChanged || revisionChanged) {
          try {
            audio.currentTime = target;
          } catch {
            /* ignore seek races */
          }
        } else if (Math.abs(audio.currentTime - target) > DRIFT_SEEK_THRESHOLD_SEC) {
          try {
            audio.currentTime = target;
          } catch {
            /* ignore */
          }
        }
        try {
          await audio.play();
          setNeedsUnlock(false);
          setLocalStatus("playing");
        } catch {
          setNeedsUnlock(true);
          setLocalStatus("blocked");
        }
      } else {
        audio.pause();
        if (forceSeek || trackChanged || revisionChanged || playbackSnap.status === "paused") {
          try {
            audio.currentTime = target;
          } catch {
            /* ignore */
          }
        }
        setLocalStatus(playbackSnap.status === "paused" ? "paused" : "stopped");
      }

      lastRevisionRef.current = playbackSnap.revision;
      setPositionSeconds(target);
    },
    [tracks, nowPlayingId, ensureSrcForTrack]
  );

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;

    const onMeta = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setMediaDurationSeconds(audio.duration);
      }
    };
    const onTime = () => {
      if (!audio.paused) {
        setPositionSeconds(audio.currentTime);
      }
    };

    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("durationchange", onMeta);
    audio.addEventListener("timeupdate", onTime);
    onMeta();

    return () => {
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("durationchange", onMeta);
      audio.removeEventListener("timeupdate", onTime);
    };
  }, [liveRoom, nowPlayingId]);

  useEffect(() => {
    if (!playback || !liveRoom) return;
    syncAudioToPlayback(playback, { forceSeek: true });
  }, [playback, liveRoom, syncAudioToPlayback]);

  useEffect(() => {
    if (!liveRoom || !playback) return undefined;
    const id = setInterval(() => {
      const audio = audioRef.current;
      if (audio && !audio.paused) return;
      setPositionSeconds(expectedPosition(playback, clockOffsetMsRef.current));
    }, 500);
    return () => clearInterval(id);
  }, [liveRoom, playback]);

  const unlockAudio = useCallback(async () => {
    primeAudioInUserGesture();
    if (playback) await syncAudioToPlayback(playback, { forceSeek: true });
  }, [playback, syncAudioToPlayback, primeAudioInUserGesture]);

  const startPlayback = useCallback(() => {
    if (!loungeId) return;
    primeAudioInUserGesture();
    socketRef?.current?.emit("lounge:playback.start", { loungeId });
  }, [socketRef, loungeId, primeAudioInUserGesture]);

  const pausePlayback = useCallback(() => {
    if (!loungeId) return;
    socketRef?.current?.emit("lounge:playback.pause", { loungeId });
  }, [socketRef, loungeId]);

  const resumePlayback = useCallback(() => {
    if (!loungeId) return;
    primeAudioInUserGesture();
    socketRef?.current?.emit("lounge:playback.resume", { loungeId });
  }, [socketRef, loungeId, primeAudioInUserGesture]);

  return {
    audioRef,
    localStatus,
    needsUnlock,
    positionSeconds,
    mediaDurationSeconds,
    unlockAudio,
    startPlayback,
    pausePlayback,
    resumePlayback,
    primeAudioInUserGesture,
  };
}
