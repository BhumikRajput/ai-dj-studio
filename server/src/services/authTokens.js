import crypto from "crypto";
import jwt from "jsonwebtoken";
import { User } from "../models/User.js";
import { RefreshToken } from "../models/RefreshToken.js";

function jwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is required");
  }
  return secret;
}

export function accessTokenExpiresInSeconds() {
  return Number(process.env.JWT_ACCESS_EXPIRES_SECONDS) || 3600;
}

function refreshTokenLifetimeMs() {
  const days = Number(process.env.JWT_REFRESH_EXPIRES_DAYS) || 7;
  return days * 24 * 60 * 60 * 1000;
}

export function signAccessToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role, typ: "access" },
    jwtSecret(),
    { expiresIn: accessTokenExpiresInSeconds() }
  );
}

function generateRefreshTokenPlain() {
  return crypto.randomBytes(48).toString("base64url");
}

function hashRefreshToken(plain) {
  return crypto.createHash("sha256").update(plain).digest("hex");
}

export async function issueAuthTokens(user) {
  const accessToken = signAccessToken(user);
  const refreshToken = generateRefreshTokenPlain();
  const tokenHash = hashRefreshToken(refreshToken);
  const expiresAt = new Date(Date.now() + refreshTokenLifetimeMs());

  await RefreshToken.create({
    userId: user._id,
    tokenHash,
    expiresAt,
  });

  const expiresIn = accessTokenExpiresInSeconds();
  return {
    accessToken,
    refreshToken,
    expiresIn,
    token: accessToken,
  };
}

export async function getUserFromJwtToken(token) {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, jwtSecret());
    if (payload.typ !== "access") {
      return null;
    }
    return await User.findById(payload.sub);
  } catch {
    return null;
  }
}

export async function refreshAuthTokens(refreshTokenPlain) {
  if (!refreshTokenPlain) {
    return null;
  }
  const tokenHash = hashRefreshToken(refreshTokenPlain);
  const stored = await RefreshToken.findOneAndDelete({
    tokenHash,
    expiresAt: { $gt: new Date() },
  });
  if (!stored) {
    return null;
  }

  const user = await User.findById(stored.userId);
  if (!user) {
    return null;
  }

  return issueAuthTokens(user);
}

export async function deleteRefreshToken(refreshTokenPlain) {
  if (!refreshTokenPlain) {
    return false;
  }
  const tokenHash = hashRefreshToken(refreshTokenPlain);
  const result = await RefreshToken.deleteOne({ tokenHash });
  return result.deletedCount > 0;
}