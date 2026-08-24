import type { AdminKind, UserRole, UserStatus } from "../../generated/prisma/client.js";
import { prisma } from "../../db.js";
import { AuthErrors } from "./auth.errors.js";
import { hashPassword, verifyPassword } from "./password.js";
import type { LoginInput, RegisterAdminInput, RegisterInput } from "./auth.validation.js";
import { isOtpEmailEnabled, sendOtpEmail } from "../../shared/otp-email.js";
import { generateRefreshToken, hashRefreshToken, signAccessToken } from "./tokens.js";

const STAFF_DOMAINS = ["cyvoriq.in", "cyvoriq.com"];
const SUPER_BOOTSTRAP_EMAIL = "ceo@cyvoriq.com";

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
  adminKind: AdminKind | null;
  status: UserStatus;
  otpVerified: boolean;
}

function isStaffDomain(email: string): boolean {
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  return STAFF_DOMAINS.includes(domain);
}

function roleForAdminKind(kind: AdminKind): UserRole {
  return kind === "ACCOUNTS" ? "ACCOUNTS" : "ADMIN";
}

function toPublicUser(user: {
  id: string;
  email: string;
  phone: string | null;
  role: UserRole;
  adminKind?: AdminKind | null;
  status: UserStatus;
  otpVerified?: boolean;
}): PublicUser {
  return {
    id: user.id,
    email: user.email,
    phone: user.phone,
    role: user.role,
    adminKind: user.adminKind ?? null,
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
  const email = input.email.trim().toLowerCase();
  if (isStaffDomain(email)) {
    throw AuthErrors.useAdminPortal();
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw AuthErrors.emailTaken();
  }

  const passwordHash = await hashPassword(input.password);
  const otpStubCode = String(Math.floor(100000 + Math.random() * 900000));
  const user = await prisma.user.create({
    data: {
      email,
      phone: input.phone,
      passwordHash,
      role: input.role,
      otpStubCode,
      otpVerified: false,
    },
  });

  try {
    await prisma.wallet.create({
      data: { userId: user.id },
    });
  } catch (err) {
    await prisma.user.delete({ where: { id: user.id } }).catch(() => undefined);
    throw err;
  }

  if (isOtpEmailEnabled()) {
    try {
      await sendOtpEmail(email, otpStubCode);
    } catch {
      await prisma.wallet.deleteMany({ where: { userId: user.id } }).catch(() => undefined);
      await prisma.user.delete({ where: { id: user.id } }).catch(() => undefined);
      throw AuthErrors.otpEmailFailed();
    }
  }

  const tokens = await issueTokenPair(user);
  const result: AuthResult = { user: toPublicUser(user), ...tokens };
  if (!isOtpEmailEnabled()) {
    result.otpStub = otpStubCode;
  }
  return result;
}

export async function registerAdmin(input: RegisterAdminInput): Promise<AuthResult> {
  const email = input.email.trim().toLowerCase();
  if (!isStaffDomain(email)) {
    throw AuthErrors.adminDomainRequired();
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw AuthErrors.emailTaken();
  }

  let allow = await prisma.adminAllowlist.findUnique({ where: { email } });

  // First-time bootstrap: ceo@cyvoriq.com may self-register as SUPER if allowlist missing.
  if (!allow && email === SUPER_BOOTSTRAP_EMAIL) {
    allow = await prisma.adminAllowlist.upsert({
      where: { email },
      create: {
        email,
        adminKind: "SUPER",
        notes: "Auto-bootstrap super admin",
      },
      update: {},
    });
  }

  if (!allow) {
    throw AuthErrors.adminNotAuthorized();
  }
  if (allow.claimedAt) {
    throw AuthErrors.emailTaken();
  }

  const passwordHash = await hashPassword(input.password);
  const role = roleForAdminKind(allow.adminKind);
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      role,
      adminKind: allow.adminKind,
      otpVerified: true,
    },
  });

  await prisma.wallet.create({ data: { userId: user.id } });
  await prisma.adminAllowlist.update({
    where: { email },
    data: { claimedAt: new Date() },
  });

  const tokens = await issueTokenPair(user);
  return { user: toPublicUser(user), ...tokens };
}

export async function login(input: LoginInput, opts?: { staffPortal?: boolean }): Promise<AuthResult> {
  const email = input.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw AuthErrors.invalidCredentials();
  }

  const passwordValid = await verifyPassword(input.password, user.passwordHash);
  if (!passwordValid) {
    throw AuthErrors.invalidCredentials();
  }

  if (user.status === "SUSPENDED" || user.status === "ARCHIVED") {
    throw AuthErrors.accountNotActive(user.status);
  }

  const isStaff = user.role === "ADMIN" || user.role === "ACCOUNTS";
  if (opts?.staffPortal) {
    if (!isStaff) throw AuthErrors.usePublicPortal();
    if (!isStaffDomain(email)) throw AuthErrors.adminDomainRequired();
  } else if (isStaff) {
    throw AuthErrors.useAdminPortal();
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

export async function resendOtpEmail(userId: string): Promise<void> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.otpVerified) {
    return;
  }
  if (!isOtpEmailEnabled()) {
    throw AuthErrors.otpEmailFailed();
  }
  const otpStubCode = String(Math.floor(100000 + Math.random() * 900000));
  await prisma.user.update({
    where: { id: userId },
    data: { otpStubCode },
  });
  try {
    await sendOtpEmail(user.email, otpStubCode);
  } catch {
    throw AuthErrors.otpEmailFailed();
  }
}

export async function verifyOtpStub(userId: string, code: string): Promise<PublicUser> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.otpVerified) {
    return toPublicUser(user);
  }
  const devBypass = !isOtpEmailEnabled() && code === "000000";
  if (code !== user.otpStubCode && !devBypass) {
    throw AuthErrors.invalidOtp();
  }
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { otpVerified: true, otpStubCode: null },
  });
  return toPublicUser(updated);
}
