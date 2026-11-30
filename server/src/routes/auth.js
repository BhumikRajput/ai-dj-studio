import { Router } from "express";
import passport from "passport";
import bcrypt from "bcryptjs";
import { User } from "../models/User.js";
import { requireAuth, issueAuthTokens } from "../middleware/auth.js";
import { refreshAuthTokens, deleteRefreshToken } from "../services/authTokens.js";

const router = Router();

async function respondWithTokens(res, statusCode, user) {
  const tokens = await issueAuthTokens(user);
  res.status(statusCode).json({
    ...tokens,
    user: user.toSafeJSON(),
  });
}

router.post("/register", async (req, res, next) => {
  try {
    const { email, displayName, password } = req.body || {};
    if (!email || !displayName || !password) {
      return res.status(400).json({ error: "email, displayName, and password are required" });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: "password must be at least 8 characters" });
    }
    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ error: "Email already registered" });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      email: email.toLowerCase().trim(),
      displayName: displayName.trim(),
      passwordHash,
    });
    await respondWithTokens(res, 201, user);
  } catch (err) {
    next(err);
  }
});

router.post("/login", (req, res, next) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: "email and password are required" });
  }

  passport.authenticate("local", { session: false }, async (err, user, info) => {
    if (err) {
      return next(err);
    }
    if (!user) {
      return res.status(401).json({ error: info?.message || "Invalid credentials" });
    }
    try {
      await respondWithTokens(res, 200, user);
    } catch (tokenErr) {
      next(tokenErr);
    }
  })(req, res, next);
});

router.post("/refresh", async (req, res, next) => {
  try {
    const refreshToken = req.body?.refreshToken;
    if (!refreshToken) {
      return res.status(400).json({ error: "refreshToken is required" });
    }
    const tokens = await refreshAuthTokens(refreshToken);
    if (!tokens) {
      return res.status(401).json({ error: "Invalid or expired refresh token" });
    }
    res.json(tokens);
  } catch (err) {
    next(err);
  }
});

router.post("/logout", async (req, res, next) => {
  try {
    const refreshToken = req.body?.refreshToken;
    if (refreshToken) {
      await deleteRefreshToken(refreshToken);
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.user.toSafeJSON() });
});

export default router;