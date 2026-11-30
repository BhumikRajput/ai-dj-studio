const WEAK_JWT_SECRETS = new Set(["change-me-to-a-long-random-string", "change-me", "secret"]);

export function warnWeakEnv() {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) {
    return;
  }
  if (WEAK_JWT_SECRETS.has(secret) || secret.length < 24) {
    console.warn(
      "JWT_SECRET looks weak or still set to the .env.example placeholder — use a long random string in server/.env."
    );
  }
}