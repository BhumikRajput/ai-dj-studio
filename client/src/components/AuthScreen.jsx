import { useAuthContext } from "../context/index.js";
import { Shell, Panel, BrandMark, Field, Alert } from "./ui.jsx";

export function AuthScreen() {
  const { mode, setMode, authForm, setAuthForm, error, setError, handleAuth } = useAuthContext();

  function switchMode(next) {
    if (next === mode) return;
    setError?.("");
    setMode(next);
  }

  return (
    <Shell>
      <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
        <BrandMark className="mb-8 text-center" subtitle="Collaborative DJ lounges · live queue · AI segues" />
        <Panel className="w-full max-w-md p-6 sm:p-8">
          <div className="mb-6 flex gap-1 rounded-xl bg-black/30 p-1" role="group" aria-label="Account mode">
            {["login", "register"].map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                className={`flex-1 rounded-lg py-2 text-sm font-medium transition ${
                  mode === m
                    ? "btn-primary rounded-lg shadow-none"
                    : "btn-ghost rounded-lg border-transparent bg-transparent hover:bg-white/5"
                }`}
                onClick={() => switchMode(m)}
              >
                {m === "login" ? "Log in" : "Register"}
              </button>
            ))}
          </div>
          <form onSubmit={handleAuth} className="flex flex-col gap-4">
            {mode === "register" && (
              <Field label="Display name">
                <input
                  className="input-field"
                  autoComplete="nickname"
                  value={authForm.displayName}
                  onChange={(e) => setAuthForm({ ...authForm, displayName: e.target.value })}
                  required
                />
              </Field>
            )}
            <Field label="Email">
              <input
                type="email"
                className="input-field"
                autoComplete="email"
                value={authForm.email}
                onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                required
              />
            </Field>
            <Field label={mode === "register" ? "Password (8+ characters)" : "Password"}>
              <input
                type="password"
                className="input-field"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={authForm.password}
                onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                minLength={8}
                required
              />
            </Field>
            {error && <Alert tone="error">{error}</Alert>}
            <button type="submit" className="btn-primary mt-1 w-full">
              {mode === "login" ? "Enter the studio" : "Create account"}
            </button>
          </form>
        </Panel>
      </div>
    </Shell>
  );
}
