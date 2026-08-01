import type { KycStatus, UserRole } from "../../generated/prisma/client.js";
import { prisma } from "../../db.js";
import { SellerErrors } from "./seller.errors.js";
import type { CreateSellerInput, UpdateSellerInput } from "./seller.validation.js";

export interface SellerProfile {
  id: string;
  userId: string;
  displayName: string;
  businessName: string | null;
  addressLine: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  country: string | null;
  kycStatus: KycStatus;
}

const SELLER_ELIGIBLE_ROLES: UserRole[] = ["SELLER", "CORPORATE"];

export async function createSeller(
  userId: string,
  userRole: UserRole,
  input: CreateSellerInput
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
  input: UpdateSellerInput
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
  // NOT_SUBMITTED or REJECTED -> PENDING. Rejected sellers can resubmit.
  return prisma.seller.update({ where: { userId }, data: { kycStatus: "PENDING" } });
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

export async function approveKyc(sellerId: string): Promise<SellerProfile> {
  await requirePendingSellerById(sellerId);
  return prisma.seller.update({ where: { id: sellerId }, data: { kycStatus: "APPROVED" } });
}

export async function rejectKyc(sellerId: string): Promise<SellerProfile> {
  await requirePendingSellerById(sellerId);
  return prisma.seller.update({ where: { id: sellerId }, data: { kycStatus: "REJECTED" } });
}

export async function getSellerById(sellerId: string): Promise<SellerProfile> {
  const seller = await prisma.seller.findUnique({ where: { id: sellerId } });
  if (!seller) {
    throw SellerErrors.profileNotFound();
  }
  return seller;
}
