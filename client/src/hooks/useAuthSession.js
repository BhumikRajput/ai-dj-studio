import { useEffect, useState } from "react";
import { api, ApiError, applyAuthResponse, clearTokens, getToken } from "../api/client.js";

const emptyAuth = { email: "", displayName: "", password: "" };

export function useAuthSession({ loadDashboard, onLogout }) {
  const [user, setUser] = useState(null);
  const [authForm, setAuthForm] = useState(emptyAuth);
  const [mode, setMode] = useState("login");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .me()
      .then(async (res) => {
        setUser(res.user);
        await loadDashboard();
      })
      .catch((err) => {
        if (err instanceof ApiError && err.code !== "NETWORK" && (err.status === 401 || err.status === 403)) {
          clearTokens();
        }
      })
      .finally(() => setLoading(false));
  }, [loadDashboard]);

  async function handleAuth(e) {
    e.preventDefault();
    setError("");
    try {
      const fn = mode === "login" ? api.login : api.register;
      const body =
        mode === "login"
          ? { email: authForm.email, password: authForm.password }
          : authForm;
      const res = await fn(body);
      applyAuthResponse(res);
      setUser(res.user);
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  }

  async function logout() {
    await api.logout();
    clearTokens();
    setUser(null);
    onLogout?.();
  }

  return {
    user,
    setUser,
    authForm,
    setAuthForm,
    mode,
    setMode,
    error,
    setError,
    loading,
    handleAuth,
    logout,
  };
}
