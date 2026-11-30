import { useCallback, useState } from "react";
import { api } from "../api/client.js";

export function useDashboard() {
  const [tracks, setTracks] = useState([]);
  const [lounges, setLounges] = useState([]);
  const [dashboard, setDashboard] = useState(null);

  const loadDashboard = useCallback(async () => {
    const [trackRes, dashRes] = await Promise.all([api.listTracks(), api.getDashboard()]);
    setTracks(trackRes.tracks);
    setDashboard(dashRes);
    const merged = [
      ...(dashRes.lounges?.quickRejoin || []),
      ...(dashRes.lounges?.hosted || []),
      ...(dashRes.lounges?.attended || []),
    ];
    const seen = new Set();
    setLounges(
      merged.filter((l) => {
        if (seen.has(l.id)) return false;
        seen.add(l.id);
        return true;
      })
    );
  }, []);

  const refreshTracks = useCallback(async () => {
    const trackRes = await api.listTracks();
    setTracks(trackRes.tracks);
  }, []);

  return {
    tracks,
    setTracks,
    lounges,
    setLounges,
    dashboard,
    loadDashboard,
    refreshTracks,
  };
}
