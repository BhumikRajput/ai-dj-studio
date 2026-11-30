import { AuthScreen } from "./components/AuthScreen.jsx";
import { LoadingScreen } from "./components/LoadingScreen.jsx";
import { StudioDashboard } from "./components/StudioDashboard.jsx";
import { StudioProviders, useAuthContext, usePlaybackContext } from "./context/index.js";

function AppContent() {
  const { user, loading } = useAuthContext();
  const { audioRef } = usePlaybackContext();

  if (loading) return <LoadingScreen />;

  if (!user) return <AuthScreen />;

  return (
    <>
      <audio ref={audioRef} preload="auto" className="sr-only" playsInline />
      <StudioDashboard />
    </>
  );
}

export default function App() {
  return (
    <StudioProviders>
      <AppContent />
    </StudioProviders>
  );
}
