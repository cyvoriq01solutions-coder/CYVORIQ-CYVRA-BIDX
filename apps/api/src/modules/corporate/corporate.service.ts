import type { ComplianceStatus, UserRole } from "../../generated/prisma/client.js";
import { prisma } from "../../db.js";
import { CorporateErrors } from "./corporate.errors.js";
import type { CreateOrganizationInput, UpdateOrganizationInput } from "./corporate.validation.js";

export interface OrganizationProfile {
  id: string;
  userId: string;
  legalName: string;
  gstNumber: string | null;
  panNumber: string | null;
  addressLine: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  country: string | null;
  complianceStatus: ComplianceStatus;
}

export async function createOrganization(
  userId: string,
  userRole: UserRole,
  input: CreateOrganizationInput
): Promise<OrganizationProfile> {
  if (userRole !== "CORPORATE") {
    throw CorporateErrors.wrongRoleForCorporate();
  }

  const existing = await prisma.organization.findUnique({ where: { userId } });
  if (existing) {
    throw CorporateErrors.profileAlreadyExists();
  }

  return prisma.organization.create({ data: { userId, ...input } });
}

export async function getOwnProfile(userId: string): Promise<OrganizationProfile> {
  const org = await prisma.organization.findUnique({ where: { userId } });
  if (!org) {
    throw CorporateErrors.profileNotFound();
  }
  return org;
}

export async function updateOwnProfile(
  userId: string,
  input: UpdateOrganizationInput
): Promise<OrganizationProfile> {
  const existing = await prisma.organization.findUnique({ where: { userId } });
  if (!existing) {
    throw CorporateErrors.profileNotFound();
  }
  return prisma.organization.update({ where: { userId }, data: input });
}

export async function submitCompliance(userId: string): Promise<OrganizationProfile> {
  const org = await prisma.organization.findUnique({ where: { userId } });
  if (!org) {
    throw CorporateErrors.profileNotFound();
  }
  if (org.complianceStatus === "PENDING") {
    throw CorporateErrors.complianceAlreadyPending();
  }
  if (org.complianceStatus === "APPROVED") {
    throw CorporateErrors.complianceAlreadyApproved();
  }
  return prisma.organization.update({ where: { userId }, data: { complianceStatus: "PENDING" } });
}

async function requirePendingOrgById(organizationId: string) {
  const org = await prisma.organization.findUnique({ where: { id: organizationId } });
  if (!org) {
    throw CorporateErrors.profileNotFound();
  }
  if (org.complianceStatus !== "PENDING") {
    throw CorporateErrors.complianceNotPending();
  }
  return org;
}

export async function approveCompliance(organizationId: string): Promise<OrganizationProfile> {
  await requirePendingOrgById(organizationId);
  return prisma.organization.update({
    where: { id: organizationId },
    data: { complianceStatus: "APPROVED" },
  });
}

export async function rejectCompliance(organizationId: string): Promise<OrganizationProfile> {
  await requirePendingOrgById(organizationId);
  return prisma.organization.update({
    where: { id: organizationId },
    data: { complianceStatus: "REJECTED" },
  });
}

export async function getOrganizationById(organizationId: string): Promise<OrganizationProfile> {
  const org = await prisma.organization.findUnique({ where: { id: organizationId } });
  if (!org) {
    throw CorporateErrors.profileNotFound();
  }
  return org;
}

/** Lists all corporate organizations awaiting Admin compliance review. */
export async function listPendingCompliance(): Promise<OrganizationProfile[]> {
  return prisma.organization.findMany({
    where: { complianceStatus: "PENDING" },
    orderBy: { updatedAt: "asc" },
  });
}
