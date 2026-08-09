import type { UserRole, UserStatus } from "../../generated/prisma/client.js";
import { prisma } from "../../db.js";
import { AuthErrors } from "./auth.errors.js";
import { hashPassword, verifyPassword } from "./password.js";
import type { LoginInput, RegisterInput } from "./auth.validation.js";
import { generateRefreshToken, hashRefreshToken, signAccessToken } from "./tokens.js";

export interface AuthResult {
  user: PublicUser;
  accessToken: string;
  refreshToken: string;
  otpStub?: string;
}

export interface PublicUser {
  id: string;
  email: string;
  phone: string | null;
  role: UserRole;
  status: UserStatus;
  otpVerified: boolean;
}

function toPublicUser(user: {
  id: string;
  email: string;
  phone: string | null;
  role: UserRole;
  status: UserStatus;
  otpVerified?: boolean;
}): PublicUser {
  return {
    id: user.id,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
    otpVerified: user.otpVerified ?? false,
  };
}

async function issueTokenPair(user: { id: string; role: UserRole }): Promise<{
  accessToken: string;
  refreshToken: string;
}> {
  const accessToken = signAccessToken({ sub: user.id, role: user.role });
  const { raw, hash, expiresAt } = generateRefreshToken();

  await prisma.refreshToken.create({
    data: { userId: user.id, tokenHash: hash, expiresAt },
  });

  return { accessToken, refreshToken: raw };
}

export async function register(input: RegisterInput): Promise<AuthResult> {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw AuthErrors.emailTaken();
  }

  const passwordHash = await hashPassword(input.password);
  const otpStubCode = String(Math.floor(100000 + Math.random() * 900000));
  const user = await prisma.user.create({
    data: {
      email: input.email,
      phone: input.phone,
      passwordHash,
      role: input.role,
      otpStubCode,
      otpVerified: false,
    },
  });

  // Pre-escrow wallet for every registered user
  await prisma.wallet.create({
    data: { userId: user.id },
  });

  const tokens = await issueTokenPair(user);
  return { user: toPublicUser(user), ...tokens, otpStub: otpStubCode };
}

export async function login(input: LoginInput): Promise<AuthResult> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user) {
    // Deliberately identical error to "wrong password" - do not reveal
    // whether an email is registered.
    throw AuthErrors.invalidCredentials();
  }

  const passwordValid = await verifyPassword(input.password, user.passwordHash);
  if (!passwordValid) {
    throw AuthErrors.invalidCredentials();
  }

  if (user.status === "SUSPENDED" || user.status === "ARCHIVED") {
    throw AuthErrors.accountNotActive(user.status);
  }

  const tokens = await issueTokenPair(user);
  return { user: toPublicUser(user), ...tokens };
}

export async function refresh(rawToken: string): Promise<AuthResult> {
  const tokenHash = hashRefreshToken(rawToken);
  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
    throw AuthErrors.invalidRefreshToken();
  }

  // Rotate: revoke the presented token and issue a brand new pair. This
  // means a stolen-then-reused refresh token gets detected as invalid the
  // moment the legitimate client rotates it.
  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { revokedAt: new Date() },
  });

  const tokens = await issueTokenPair(stored.user);
  return { user: toPublicUser(stored.user), ...tokens };
}

export async function logout(rawToken: string): Promise<void> {
  const tokenHash = hashRefreshToken(rawToken);
  await prisma.refreshToken.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function getProfile(userId: string): Promise<PublicUser> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  return toPublicUser(user);
}

export async function verifyOtpStub(userId: string, code: string): Promise<PublicUser> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.otpVerified) {
    return toPublicUser(user);
  }
  // Phase 1 stub: accept the issued code OR universal demo code 000000
  if (code !== user.otpStubCode && code !== "000000") {
    throw AuthErrors.invalidOtp();
  }
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { otpVerified: true, otpStubCode: null },
  });
  return toPublicUser(updated);
}
