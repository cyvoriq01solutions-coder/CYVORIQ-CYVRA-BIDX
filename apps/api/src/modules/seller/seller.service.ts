import type { UserRole } from "../../generated/prisma/client.js";
import { prisma } from "../../db.js";
import { DomainError } from "../../shared/domain-error.js";
import type { CreateSellerInput, UpdateSellerInput } from "./seller.validation.js";

export interface SellerProfile {
  id: string;
  userId: string;
  displayName: string;
  businessName: string | null;
  panNumber: string | null;
  aadhaarLast4: string | null;
  bankAccount: string | null;
  bankIfsc: string | null;
  addressLine: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  country: string | null;
  kycStatus: string;
  kycNotes: string | null;
}

const SELLER_ELIGIBLE_ROLES: UserRole[] = ["INDIVIDUAL", "SELLER", "CORPORATE"];

export const SellerErrors = {
  wrongRoleForSeller: () =>
    new DomainError(
      "SELLER_ROLE_REQUIRED",
      "Only Individual or Corporate users can create a seller/KYC profile.",
      403,
    ),
  profileAlreadyExists: () =>
    new DomainError("SELLER_PROFILE_EXISTS", "This user already has a seller profile.", 409),
  profileNotFound: () => new DomainError("SELLER_NOT_FOUND", "Seller profile not found.", 404),
  kycAlreadyPending: () =>
    new DomainError("KYC_ALREADY_PENDING", "KYC is already pending review.", 409),
  kycAlreadyApproved: () =>
    new DomainError("KYC_ALREADY_APPROVED", "KYC is already approved.", 409),
  kycNotPending: () =>
    new DomainError("KYC_NOT_PENDING", "KYC is not in PENDING state.", 409),
};

export async function createSeller(
  userId: string,
  userRole: UserRole,
  input: CreateSellerInput,
): Promise<SellerProfile> {
  if (!SELLER_ELIGIBLE_ROLES.includes(userRole)) {
    throw SellerErrors.wrongRoleForSeller();
  }

  const existing = await prisma.seller.findUnique({ where: { userId } });
  if (existing) {
    throw SellerErrors.profileAlreadyExists();
  }

  return prisma.seller.create({ data: { userId, ...input } });
}

export async function getOwnProfile(userId: string): Promise<SellerProfile> {
  const seller = await prisma.seller.findUnique({ where: { userId } });
  if (!seller) {
    throw SellerErrors.profileNotFound();
  }
  return seller;
}

export async function updateOwnProfile(
  userId: string,
  input: UpdateSellerInput,
): Promise<SellerProfile> {
  const existing = await prisma.seller.findUnique({ where: { userId } });
  if (!existing) {
    throw SellerErrors.profileNotFound();
  }
  return prisma.seller.update({ where: { userId }, data: input });
}

export async function submitKyc(userId: string): Promise<SellerProfile> {
  const seller = await prisma.seller.findUnique({ where: { userId } });
  if (!seller) {
    throw SellerErrors.profileNotFound();
  }
  if (seller.kycStatus === "PENDING") {
    throw SellerErrors.kycAlreadyPending();
  }
  if (seller.kycStatus === "APPROVED") {
    throw SellerErrors.kycAlreadyApproved();
  }
  return prisma.seller.update({
    where: { userId },
    data: { kycStatus: "PENDING", kycNotes: null },
  });
}

async function requirePendingSellerById(sellerId: string) {
  const seller = await prisma.seller.findUnique({ where: { id: sellerId } });
  if (!seller) {
    throw SellerErrors.profileNotFound();
  }
  if (seller.kycStatus !== "PENDING") {
    throw SellerErrors.kycNotPending();
  }
  return seller;
}

export async function getSellerById(sellerId: string): Promise<SellerProfile> {
  const seller = await prisma.seller.findUnique({ where: { id: sellerId } });
  if (!seller) {
    throw SellerErrors.profileNotFound();
  }
  return seller;
}

export async function listPendingKyc() {
  return prisma.seller.findMany({
    where: { kycStatus: "PENDING" },
    include: {
      user: {
        select: { email: true, phone: true, otpVerified: true, createdAt: true },
      },
    },
    orderBy: { updatedAt: "asc" },
  });
}

export async function approveKyc(sellerId: string): Promise<SellerProfile> {
  await requirePendingSellerById(sellerId);
  return prisma.seller.update({
    where: { id: sellerId },
    data: { kycStatus: "APPROVED", kycNotes: null },
  });
}

export async function rejectKyc(sellerId: string, notes?: string): Promise<SellerProfile> {
  await requirePendingSellerById(sellerId);
  return prisma.seller.update({
    where: { id: sellerId },
    data: { kycStatus: "REJECTED", kycNotes: notes ?? null },
  });
}
