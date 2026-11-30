import { createContext, useCallback, useContext } from "react";
import { useAuthSession } from "../hooks/useAuthSession.js";
import { useDashboard } from "../hooks/useDashboard.js";
import { useLoungePlayback } from "../hooks/useLoungePlayback.js";
import { useLoungeRoom } from "../hooks/useLoungeRoom.js";

const StudioContext = createContext(null);
StudioContext.displayName = "StudioContext";

function useStudioContext() {
  const value = useContext(StudioContext);
  if (value == null) {
    throw new Error("Studio context is missing — wrap the tree in StudioProviders.");
  }
  return value;
}

export function StudioProviders({ children }) {
  const dashboard = useDashboard();
  const { setLounges, setTracks, loadDashboard, tracks } = dashboard;

  const onLogout = useCallback(() => {
    setLounges([]);
    setTracks([]);
  }, [setLounges, setTracks]);

  const auth = useAuthSession({ loadDashboard, onLogout });

  const lounge = useLoungeRoom({
    user: auth.user,
    tracks,
    loadDashboard,
    setError: auth.setError,
  });

  const playback = useLoungePlayback({
    liveRoom: lounge.liveRoom,
    loungeId: lounge.lounge?.id,
    tracks,
    nowPlayingId: lounge.nowPlayingId,
    playback: lounge.playbackLive,
    socketRef: lounge.socketRef,
  });

  const value = { auth, dashboard, lounge, playback };

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
}

export function useAuthContext() {
  return useStudioContext().auth;
}

export function useDashboardContext() {
  return useStudioContext().dashboard;
}

export function useLoungeContext() {
  return useStudioContext().lounge;
}

export function usePlaybackContext() {
  return useStudioContext().playback;
}
