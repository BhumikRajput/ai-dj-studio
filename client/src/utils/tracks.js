export function findTrack(tracks, id) {
  if (!id) return null;
  return tracks.find((x) => x.id === id) ?? null;
}

export function trackTitle(tracks, id) {
  const t = findTrack(tracks, id);
  return t?.title ?? (id ? `Track …${id.slice(-6)}` : "—");
}
