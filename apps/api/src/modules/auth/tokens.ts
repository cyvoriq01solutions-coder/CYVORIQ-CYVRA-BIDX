import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import type { UserRole } from "../../generated/prisma/client.js";

export interface AccessTokenPayload {
  sub: string; // user id
  role: UserRole;
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function signAccessToken(payload: AccessTokenPayload): string {
  const secret = requireEnv("JWT_ACCESS_SECRET");
  const ttl = process.env.JWT_ACCESS_TTL ?? "15m";
  return jwt.sign(payload, secret, { expiresIn: ttl } as jwt.SignOptions);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const secret = requireEnv("JWT_ACCESS_SECRET");
  return jwt.verify(token, secret) as AccessTokenPayload;
}

// Refresh tokens are opaque random strings, not JWTs. We store only their
// SHA-256 hash in the database, so a database read alone never yields a
// usable token - the same pattern as password storage.
export function generateRefreshToken(): { raw: string; hash: string; expiresAt: Date } {
  const raw = crypto.randomBytes(48).toString("hex");
  const hash = hashRefreshToken(raw);
  const ttlDays = Number(process.env.JWT_REFRESH_TTL_DAYS ?? 30);
  const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);
  return { raw, hash, expiresAt };
}

export function hashRefreshToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}
