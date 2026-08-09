import type { UserRole } from "../../generated/prisma/client.js";
import { prisma } from "../../db.js";
import { BuyerErrors } from "./buyer.errors.js";
import type { CreateBuyerInput, UpdateBuyerInput } from "./buyer.validation.js";

export interface BuyerProfile {
  id: string;
  userId: string;
  displayName: string;
  businessName: string | null;
  gstNumber: string | null;
  addressLine: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  country: string | null;
}

export async function createBuyer(
  userId: string,
  userRole: UserRole,
  input: CreateBuyerInput
): Promise<BuyerProfile> {
  if (userRole !== "BUYER" && userRole !== "INDIVIDUAL") {
    throw BuyerErrors.wrongRoleForBuyer();
  }

  const existing = await prisma.buyer.findUnique({ where: { userId } });
  if (existing) {
    throw BuyerErrors.profileAlreadyExists();
  }

  return prisma.buyer.create({ data: { userId, ...input } });
}

export async function getOwnProfile(userId: string): Promise<BuyerProfile> {
  const buyer = await prisma.buyer.findUnique({ where: { userId } });
  if (!buyer) {
    throw BuyerErrors.profileNotFound();
  }
  return buyer;
}

export async function updateOwnProfile(
  userId: string,
  input: UpdateBuyerInput
): Promise<BuyerProfile> {
  const existing = await prisma.buyer.findUnique({ where: { userId } });
  if (!existing) {
    throw BuyerErrors.profileNotFound();
  }
  return prisma.buyer.update({ where: { userId }, data: input });
}

export async function getBuyerById(buyerId: string): Promise<BuyerProfile> {
  const buyer = await prisma.buyer.findUnique({ where: { id: buyerId } });
  if (!buyer) {
    throw BuyerErrors.profileNotFound();
  }
  return buyer;
}
