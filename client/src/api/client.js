import { apiUrl } from "../config/apiOrigin.js";

const ACCESS_KEY = "ai-dj-studio-access-token";
const REFRESH_KEY = "ai-dj-studio-refresh-token";

export function getToken() {
  return localStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_KEY);
}

export function setToken(accessToken, refreshToken) {
  if (accessToken) {
    localStorage.setItem(ACCESS_KEY, accessToken);
  } else {
    localStorage.removeItem(ACCESS_KEY);
  }
  if (refreshToken !== undefined) {
    if (refreshToken) {
      localStorage.setItem(REFRESH_KEY, refreshToken);
    } else {
      localStorage.removeItem(REFRESH_KEY);
    }
  }
}

export function clearTokens() {
  setToken(null, null);
}

function applyAuthResponse(data) {
  const access = data.accessToken || data.token;
  if (access) {
    setToken(access, data.refreshToken ?? getRefreshToken());
  }
  if (data.refreshToken) {
    localStorage.setItem(REFRESH_KEY, data.refreshToken);
  }
}

let refreshPromise = null;

async function refreshAccessToken() {
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    return false;
  }
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const res = await fetch(apiUrl("/api/auth/refresh"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        clearTokens();
        return false;
      }
      applyAuthResponse(data);
      return true;
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

export class ApiError extends Error {
  constructor(message, { status, code, body } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

function isTransientFetchError(err) {
  return (
    err instanceof TypeError ||
    err?.cause?.code === "ECONNREFUSED" ||
    err?.cause?.code === "ECONNRESET"
  );
}

async function fetchWithRetry(path, options, { attempts = 1, delayMs = 400 } = {}) {
  let lastErr;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await fetch(path, options);
    } catch (err) {
      lastErr = err;
      if (!isTransientFetchError(err) || i === attempts - 1) {
        throw new ApiError("API unreachable — is the server running on port 4000?", { code: "NETWORK" });
      }
      await new Promise((r) => setTimeout(r, delayMs * (i + 1)));
    }
  }
  throw lastErr;
}

async function request(path, options = {}, retried = false) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const method = (options.method || "GET").toUpperCase();
  const retryTransient = method === "GET" || path === "/api/auth/me";
  const res = await fetchWithRetry(apiUrl(path), { ...options, headers }, {
    attempts: retryTransient ? 8 : 1,
    delayMs: 350,
  });
  const data = await res.json().catch(() => ({}));

  if (res.status === 401 && !retried && getRefreshToken() && !path.includes("/api/auth/refresh")) {
    const ok = await refreshAccessToken();
    if (ok) {
      return request(path, options, true);
    }
  }

  if (!res.ok) {
    throw new ApiError(data.error || res.statusText || "Request failed", {
      status: res.status,
      code: data.code,
      body: data,
    });
  }
  return data;
}

export const api = {
  register: (body) => request("/api/auth/register", { method: "POST", body: JSON.stringify(body) }),
  login: (body) => request("/api/auth/login", { method: "POST", body: JSON.stringify(body) }),
  logout: () =>
    request("/api/auth/logout", {
      method: "POST",
      body: JSON.stringify({ refreshToken: getRefreshToken() }),
    }).catch(() => {}),
  me: () => request("/api/auth/me"),
  listTracks: () => request("/api/tracks"),
  createTrack: (body) => request("/api/tracks", { method: "POST", body: JSON.stringify(body) }),
  createLounge: (body) => request("/api/lounges", { method: "POST", body: JSON.stringify(body) }),
  myLounges: () => request("/api/lounges/mine"),
  getDashboard: () => request("/api/dashboard"),
  askAiDj: (loungeId, body) =>
    request(`/api/lounges/${loungeId}/ai/ask`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  joinLounge: (id) => request(`/api/lounges/${id}/join`, { method: "POST", body: "{}" }),
  joinByInviteCode: (inviteCode) =>
    request("/api/lounges/join-by-code", {
      method: "POST",
      body: JSON.stringify({ inviteCode }),
    }),
  leaveLounge: (id) => request(`/api/lounges/${id}/leave`, { method: "POST", body: "{}" }),
  endLounge: (id) => request(`/api/lounges/${id}/end`, { method: "POST", body: "{}" }),
  addCoHost: (loungeId, userId) =>
    request(`/api/lounges/${loungeId}/co-hosts`, {
      method: "POST",
      body: JSON.stringify({ userId }),
    }),
  removeCoHost: (loungeId, userId) =>
    request(`/api/lounges/${loungeId}/co-hosts/${userId}`, { method: "DELETE" }),
  setLoungeLock: (loungeId, locked) =>
    request(`/api/lounges/${loungeId}/moderation/lock`, {
      method: "POST",
      body: JSON.stringify({ locked }),
    }),
  setParticipantMute: (loungeId, userId, muted) =>
    request(`/api/lounges/${loungeId}/moderation/mute`, {
      method: "POST",
      body: JSON.stringify({ userId, muted }),
    }),
  removeParticipant: (loungeId, userId) =>
    request(`/api/lounges/${loungeId}/moderation/remove`, {
      method: "POST",
      body: JSON.stringify({ userId }),
    }),
  transferHost: (loungeId, userId) =>
    request(`/api/lounges/${loungeId}/transfer-host`, {
      method: "POST",
      body: JSON.stringify({ userId }),
    }),
  requestSegue: (loungeId, body) =>
    request(`/api/lounges/${loungeId}/ai/segue`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
};

export { applyAuthResponse };
