import { apiUrl } from "../config/apiOrigin.js";

export const DRIFT_SEEK_THRESHOLD_SEC = 0.35;

export function resolveMediaUrl(audioAssetUrl) {
  if (!audioAssetUrl) return "";
  const trimmed = String(audioAssetUrl).trim();
  if (/^file:/i.test(trimmed)) {
    return "";
  }
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  if (trimmed.startsWith("/")) {
    return apiUrl(trimmed);
  }
  return apiUrl(`/${trimmed}`);
}

export function waitForAudioMeta(audio) {
  if (audio.readyState >= HTMLMediaElement.HAVE_METADATA) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const done = () => {
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("error", onErr);
      resolve();
    };
    const onErr = () => {
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("error", onErr);
      reject(new Error("Audio failed to load"));
    };
    const onMeta = done;
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("error", onErr);
    audio.load();
  });
}

export function expectedPosition(playback, clockOffsetMs) {
  if (!playback) return 0;
  const serverNow = Date.now() + clockOffsetMs;
  if (playback.status === "playing" && playback.anchorServerMs != null) {
    return playback.offsetSeconds + (serverNow - playback.anchorServerMs) / 1000;
  }
  return playback.positionSeconds ?? playback.offsetSeconds ?? 0;
}
