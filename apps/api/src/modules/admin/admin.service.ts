import { prisma } from "../../db.js";
import { DomainError } from "../../shared/domain-error.js";
import { AuthErrors } from "../auth/auth.errors.js";
import { adminAllowlistSchema } from "../auth/auth.validation.js";

const STAFF_DOMAINS = ["cyvoriq.in", "cyvoriq.com"];

export const REPORT_CATALOG = [
  { key: "kyc-pending", title: "KYC pending approvals", audience: "TECH / SUPER" },
  { key: "verification-queue", title: "Device verification queue", audience: "TECH / SUPER" },
  { key: "evidence-activity", title: "Evidence upload activity", audience: "TECH / SUPER" },
  { key: "users-summary", title: "Registered users summary", audience: "SUPER" },
  { key: "wallets", title: "Wallet balances (pre-escrow)", audience: "ACCOUNTS / SUPER" },
  { key: "auctions", title: "Auctions overview", audience: "SUPER / TECH" },
  { key: "erase-addons", title: "CYVRA ERASE add-on orders", audience: "ACCOUNTS / SUPER / TECH" },
] as const;

export async function requireSuper(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.role !== "ADMIN" || user.adminKind !== "SUPER") {
    throw AuthErrors.forbidden();
  }
  return user;
}

export async function getDashboard(userId: string) {
  const me = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const [
    usersTotal,
    kycPending,
    devicesAwaiting,
    devicesRework,
    devicesAuthorized,
    evidenceUploads,
    walletsActive,
    walletsFrozen,
    auctionsLive,
    allowlistPending,
    compliancePending,
    addonsPending,
    settlementsPending,
  ] = await Promise.all([
    prisma.user.count({ where: { role: { in: ["INDIVIDUAL", "BUYER", "SELLER", "CORPORATE"] } } }),
    prisma.seller.count({ where: { kycStatus: "PENDING" } }),
    prisma.device.count({ where: { status: "AWAITING_VERIFICATION" } }),
    prisma.device.count({ where: { status: "REWORK" } }),
    prisma.device.count({ where: { status: { in: ["AUTHORIZED", "ACTIVE"] } } }),
    prisma.deviceEvidence.count(),
    prisma.wallet.count({ where: { status: "ACTIVE" } }),
    prisma.wallet.count({ where: { status: "FROZEN" } }),
    prisma.auction.count({ where: { status: "PUBLISHED" } }),
    prisma.adminAllowlist.count({ where: { claimedAt: null } }),
    prisma.organization.count({ where: { complianceStatus: "PENDING" } }),
    prisma.deviceAddonOrder.count({ where: { status: { in: ["TOKEN_ISSUED", "HUB_SCHEDULED"] } } }),
    prisma.auction.count({ where: { status: "CLOSED", settlementStatus: "PENDING", winningBidId: { not: null } } }),
  ]);

  return {
    me: {
      email: me.email,
      role: me.role,
      adminKind: me.adminKind,
    },
    metrics: {
      usersTotal,
      kycPending,
      devicesAwaiting,
      devicesRework,
      devicesAuthorized,
      evidenceUploads,
      walletsActive,
      walletsFrozen,
      auctionsLive,
      allowlistPending,
      compliancePending,
      addonsPending,
      settlementsPending,
      cyvoriqApprovalsPending: kycPending + compliancePending + devicesAwaiting,
    },
  };
}

export async function listAllowlist() {
  return prisma.adminAllowlist.findMany({ orderBy: { createdAt: "desc" } });
}

export async function upsertAllowlist(body: unknown, createdById: string) {
  const input = adminAllowlistSchema.parse(body);
  const email = input.email.trim().toLowerCase();
  const domain = email.split("@")[1] ?? "";
  if (!STAFF_DOMAINS.includes(domain)) {
    throw AuthErrors.adminDomainRequired();
  }
  return prisma.adminAllowlist.upsert({
    where: { email },
    create: {
      email,
      adminKind: input.adminKind,
      notes: input.notes,
      createdById,
    },
    update: {
      adminKind: input.adminKind,
      notes: input.notes,
      createdById,
      claimedAt: null,
    },
  });
}

export async function deleteAllowlist(id: string) {
  await prisma.adminAllowlist.delete({ where: { id } });
}

interface ReportData {
  key: string;
  title: string;
  generatedAt: string;
  columns: string[];
  rows: string[][];
}

const reportBuilders: Record<string, (generatedAt: string) => Promise<ReportData>> = {
  "kyc-pending": async (generatedAt) => {
    const rows = await prisma.seller.findMany({
      where: { kycStatus: "PENDING" },
      include: { user: { select: { email: true, createdAt: true } } },
      orderBy: { updatedAt: "desc" },
    });
    return {
      key: "kyc-pending",
      title: "KYC pending approvals",
      generatedAt,
      columns: ["sellerId", "displayName", "email", "pan", "updatedAt"],
      rows: rows.map((r) => [r.id, r.displayName, r.user.email, r.panNumber ?? "", r.updatedAt.toISOString()]),
    };
  },
  "verification-queue": async (generatedAt) => {
    const rows = await prisma.device.findMany({
      where: { status: { in: ["AWAITING_VERIFICATION", "REWORK"] } },
      include: {
        owner: { select: { email: true } },
        _count: { select: { evidence: true } },
      },
      orderBy: { updatedAt: "desc" },
    });
    return {
      key: "verification-queue",
      title: "Device verification queue",
      generatedAt,
      columns: ["deviceId", "manufacturer", "model", "status", "ownerEmail", "evidenceCount", "updatedAt"],
      rows: rows.map((r) => [
        r.id,
        r.manufacturer,
        r.model,
        r.status,
        r.owner.email,
        String(r._count.evidence),
        r.updatedAt.toISOString(),
      ]),
    };
  },
  "users-summary": async (generatedAt) => {
    const rows = await prisma.user.findMany({
      where: { role: { in: ["INDIVIDUAL", "BUYER", "SELLER", "CORPORATE"] } },
      orderBy: { createdAt: "desc" },
      take: 5000,
    });
    return {
      key: "users-summary",
      title: "Registered users summary",
      generatedAt,
      columns: ["userId", "email", "role", "status", "otpVerified", "createdAt"],
      rows: rows.map((r) => [r.id, r.email, r.role, r.status, String(r.otpVerified), r.createdAt.toISOString()]),
    };
  },
  wallets: async (generatedAt) => {
    const rows = await prisma.wallet.findMany({
      include: { user: { select: { email: true, role: true } } },
      orderBy: { updatedAt: "desc" },
    });
    return {
      key: "wallets",
      title: "Wallet balances (pre-escrow)",
      generatedAt,
      columns: ["walletId", "email", "role", "balance", "currency", "status", "updatedAt"],
      rows: rows.map((r) => [
        r.id,
        r.user.email,
        r.user.role,
        r.balance.toString(),
        r.currency,
        r.status,
        r.updatedAt.toISOString(),
      ]),
    };
  },
  auctions: async (generatedAt) => {
    const rows = await prisma.auction.findMany({ orderBy: { endTime: "desc" }, take: 2000 });
    return {
      key: "auctions",
      title: "Auctions overview",
      generatedAt,
      columns: ["auctionId", "deviceId", "status", "reservePrice", "highestBid", "endTime"],
      rows: rows.map((r) => [
        r.id,
        r.deviceId,
        r.status,
        r.reservePrice.toString(),
        r.currentHighestBid?.toString() ?? "",
        r.endTime.toISOString(),
      ]),
    };
  },
  "evidence-activity": async (generatedAt) => {
    const rows = await prisma.deviceEvidence.findMany({
      include: {
        device: {
          select: {
            manufacturer: true,
            model: true,
            status: true,
            owner: { select: { email: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 5000,
    });
    return {
      key: "evidence-activity",
      title: "Evidence upload activity",
      generatedAt,
      columns: ["evidenceId", "type", "fileName", "device", "ownerEmail", "deviceStatus", "createdAt"],
      rows: rows.map((r) => [
        r.id,
        r.type,
        r.fileName,
        `${r.device.manufacturer} ${r.device.model}`,
        r.device.owner.email,
        r.device.status,
        r.createdAt.toISOString(),
      ]),
    };
  },
  "erase-addons": async (generatedAt) => {
    const rows = await prisma.deviceAddonOrder.findMany({
      include: {
        device: { select: { manufacturer: true, model: true, serialNumber: true } },
        seller: { select: { email: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 2000,
    });
    return {
      key: "erase-addons",
      title: "CYVRA ERASE add-on orders",
      generatedAt,
      columns: ["orderId", "product", "mode", "status", "billingType", "feeInr", "sellerEmail", "device", "certificateRef", "createdAt"],
      rows: rows.map((r) => [
        r.id,
        r.product,
        r.mode,
        r.status,
        r.billingType,
        r.feeInr.toString(),
        r.seller.email,
        `${r.device.manufacturer} ${r.device.model}`,
        r.certificateRef ?? r.activationToken ?? "",
        r.createdAt.toISOString(),
      ]),
    };
  },
};

export async function getReport(key: string): Promise<ReportData> {
  const builder = reportBuilders[key];
  if (!builder) {
    throw new DomainError("REPORT_UNKNOWN", `Unknown report: ${key}`, 404);
  }
  return builder(new Date().toISOString());
}
