import type {
  AdminAnalyticsData,
  AdminAuctionIntelligenceRow,
  AdminBidLadderItem,
  AdminBuyerDetail,
  AdminBuyerRow,
  AdminCategoryMetric,
  AdminExtremeSale,
  AdminRangeKey,
  AdminSellerDetail,
  AdminSellerRow,
  BuyerDeviceFeedItem,
  DeviceCategory,
  StaffInventoryRow,
} from "@cyvra/shared";
import { z } from "zod";
import { prisma } from "../../db.js";
import { DomainError } from "../../shared/domain-error.js";
import { AuthErrors } from "../auth/auth.errors.js";
import { requireSuper } from "./admin.service.js";

const VALID_RANGES = new Set<AdminRangeKey>(["7d", "30d", "90d", "all"]);
const ALL_CATEGORIES: DeviceCategory[] = [
  "LAPTOP",
  "DESKTOP",
  "MOBILE",
  "TABLET",
  "SERVER",
  "NETWORKING",
  "PERIPHERAL",
];

function money(val: number): string {
  return val.toFixed(2);
}

function toNum(val: { toString(): string } | string | number | null | undefined): number {
  if (val === null || val === undefined) return 0;
  const n = Number(typeof val === "object" ? val.toString() : val);
  return Number.isFinite(n) ? n : 0;
}

function getRangeCutoff(range: AdminRangeKey): Date | null {
  if (range === "all") return null;
  const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
  return new Date(Date.now() - days * 86_400_000);
}

export function parseRangeKey(raw?: string): AdminRangeKey {
  if (raw && VALID_RANGES.has(raw as AdminRangeKey)) {
    return raw as AdminRangeKey;
  }
  return "all";
}

function resolveUserDisplayName(u: {
  email: string;
  seller?: { displayName: string; businessName: string | null } | null;
  organization?: { legalName: string } | null;
  buyer?: { displayName: string; businessName: string | null } | null;
}): string {
  return (
    u.organization?.legalName ||
    u.seller?.displayName ||
    u.buyer?.displayName ||
    u.email.split("@")[0] ||
    u.email
  );
}

function buildAuctionRow(a: {
  id: string;
  deviceId: string;
  sellerId: string;
  status: "DRAFT" | "PUBLISHED" | "CLOSED";
  settlementStatus: "PENDING" | "SETTLED" | "FAILED" | "WAIVED";
  reservePrice: { toString(): string };
  bidIncrement: { toString(): string };
  currentHighestBid: { toString(): string } | null;
  winningBidId: string | null;
  platformFeeInr: { toString(): string } | null;
  addonFeeInr: { toString(): string } | null;
  sellerPayoutInr: { toString(): string } | null;
  startTime: Date;
  endTime: Date;
  settledAt: Date | null;
  device: {
    category: DeviceCategory;
    manufacturer: string;
    model: string;
    serialNumber: string | null;
    grade: "A_PLUS" | "A" | "B" | "C" | "SCRAP" | null;
    diagnosticVerified: boolean;
    eraseCertified: boolean;
  };
  seller: {
    email: string;
    role: "INDIVIDUAL" | "BUYER" | "SELLER" | "CORPORATE" | "ADMIN" | "ACCOUNTS";
    seller?: { displayName: string; businessName: string | null } | null;
    organization?: { legalName: string } | null;
  };
  bids: Array<{
    id: string;
    amount: { toString(): string };
    bidderId: string;
    bidder: {
      email: string;
      buyer?: { displayName: string; businessName: string | null } | null;
      seller?: { displayName: string; businessName: string | null } | null;
      organization?: { legalName: string } | null;
    };
  }>;
}): AdminAuctionIntelligenceRow {
  const amounts = a.bids.map((b) => toNum(b.amount));
  const lowestBidNum = amounts.length > 0 ? Math.min(...amounts) : null;
  const highestBidNum =
    amounts.length > 0
      ? Math.max(...amounts)
      : a.currentHighestBid
        ? toNum(a.currentHighestBid)
        : null;

  const winBid =
    (a.winningBidId ? a.bids.find((b) => b.id === a.winningBidId) : null) ??
    (a.bids.length > 0
      ? a.bids.reduce((best, cur) => (toNum(cur.amount) > toNum(best.amount) ? cur : best))
      : null);

  const isSold = a.status === "CLOSED" && Boolean(a.winningBidId);
  const outcome: AdminAuctionIntelligenceRow["outcome"] =
    a.status === "PUBLISHED"
      ? "LIVE"
      : a.status === "DRAFT"
        ? "DRAFT"
        : isSold
          ? "SOLD"
          : "UNSOLD";

  const reserveNum = toNum(a.reservePrice);
  const soldNum = isSold ? (winBid ? toNum(winBid.amount) : highestBidNum) : null;
  const referenceNum = soldNum ?? highestBidNum;
  const spreadPct =
    referenceNum !== null && reserveNum > 0
      ? Math.round(((referenceNum - reserveNum) / reserveNum) * 1000) / 10
      : null;

  return {
    auctionId: a.id,
    deviceId: a.deviceId,
    category: a.device.category,
    manufacturer: a.device.manufacturer,
    model: a.device.model,
    serialNumber: a.device.serialNumber,
    grade: a.device.grade,
    diagnosticVerified: a.device.diagnosticVerified,
    eraseCertified: a.device.eraseCertified,
    sellerId: a.sellerId,
    sellerName: resolveUserDisplayName(a.seller),
    sellerEmail: a.seller.email,
    sellerRole: a.seller.role,
    status: a.status,
    outcome,
    settlementStatus: a.settlementStatus,
    reservePrice: a.reservePrice.toString(),
    bidIncrement: a.bidIncrement.toString(),
    lowestBid: lowestBidNum !== null ? money(lowestBidNum) : null,
    highestBid: highestBidNum !== null ? money(highestBidNum) : null,
    soldPrice: soldNum !== null ? money(soldNum) : null,
    spreadPct,
    bidCount: a.bids.length,
    winningBuyerId: winBid?.bidderId ?? null,
    winningBuyerName: winBid ? resolveUserDisplayName(winBid.bidder) : null,
    winningBuyerEmail: winBid?.bidder.email ?? null,
    platformFeeInr: a.platformFeeInr?.toString() ?? null,
    addonFeeInr: a.addonFeeInr?.toString() ?? null,
    sellerPayoutInr: a.sellerPayoutInr?.toString() ?? null,
    startTime: a.startTime.toISOString(),
    endTime: a.endTime.toISOString(),
    settledAt: a.settledAt?.toISOString() ?? null,
  };
}

/** Computes macro executive KPIs, SLA alerts, category charts, conversion funnel, and sales leaderboard. */
export async function getAnalytics(userId: string, rangeRaw?: string): Promise<AdminAnalyticsData> {
  const me = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const range = parseRangeKey(rangeRaw);
  const cutoff = getRangeCutoff(range);
  const financialsVisible = me.role === "ACCOUNTS" || me.adminKind === "SUPER";

  const [
    kycPending,
    compliancePending,
    devicesAwaiting,
    devicesRework,
    hubWipesPending,
    settlementsPending,
    walletsFrozen,
    allowlistPending,
    users,
    devices,
    auctions,
    addons,
    wallets,
  ] = await Promise.all([
    prisma.seller.count({ where: { kycStatus: "PENDING" } }),
    prisma.organization.count({ where: { complianceStatus: "PENDING" } }),
    prisma.device.count({ where: { status: "AWAITING_VERIFICATION" } }),
    prisma.device.count({ where: { status: "REWORK" } }),
    prisma.deviceAddonOrder.count({ where: { mode: "MANAGED_HUB", status: "HUB_SCHEDULED" } }),
    prisma.auction.count({
      where: { status: "CLOSED", settlementStatus: "PENDING", winningBidId: { not: null } },
    }),
    prisma.wallet.count({ where: { status: "FROZEN" } }),
    prisma.adminAllowlist.count({ where: { claimedAt: null } }),
    prisma.user.findMany({
      where: { role: { in: ["INDIVIDUAL", "SELLER", "CORPORATE", "BUYER"] } },
      select: {
        id: true,
        role: true,
        seller: { select: { kycStatus: true } },
        organization: { select: { complianceStatus: true } },
        wallet: { select: { balance: true, heldBalance: true } },
        _count: { select: { bids: true } },
      },
    }),
    prisma.device.findMany({
      where: cutoff ? { createdAt: { gte: cutoff } } : undefined,
      select: {
        id: true,
        category: true,
        status: true,
        eraseCertified: true,
      },
    }),
    prisma.auction.findMany({
      where: cutoff ? { createdAt: { gte: cutoff } } : undefined,
      include: {
        device: {
          select: {
            category: true,
            manufacturer: true,
            model: true,
            serialNumber: true,
            grade: true,
            diagnosticVerified: true,
            eraseCertified: true,
          },
        },
        seller: {
          select: {
            email: true,
            role: true,
            seller: { select: { displayName: true, businessName: true } },
            organization: { select: { legalName: true } },
          },
        },
        bids: {
          select: {
            id: true,
            amount: true,
            bidderId: true,
            bidder: {
              select: {
                email: true,
                buyer: { select: { displayName: true, businessName: true } },
                seller: { select: { displayName: true, businessName: true } },
                organization: { select: { legalName: true } },
              },
            },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.deviceAddonOrder.findMany({
      where: cutoff ? { createdAt: { gte: cutoff } } : undefined,
      select: {
        deviceId: true,
        mode: true,
        status: true,
        billingType: true,
        feeInr: true,
      },
    }),
    prisma.wallet.findMany({
      select: { balance: true, heldBalance: true },
    }),
  ]);

  const auctionRows = auctions.map(buildAuctionRow);
  const soldRows = auctionRows.filter((r) => r.outcome === "SOLD" && r.soldPrice !== null);
  const liveRows = auctionRows.filter((r) => r.outcome === "LIVE");
  const closedRows = auctionRows.filter((r) => r.status === "CLOSED");
  const unsoldRows = auctionRows.filter((r) => r.outcome === "UNSOLD");

  const allBidsNum: number[] = [];
  for (const a of auctions) {
    for (const b of a.bids) {
      allBidsNum.push(toNum(b.amount));
    }
  }

  let totalGmv = 0;
  let totalReserveOnSold = 0;
  let platformFeeTotal = 0;
  let sellerPayoutsTotal = 0;
  let highestSold: AdminExtremeSale | null = null;
  let lowestSold: AdminExtremeSale | null = null;

  for (const row of soldRows) {
    const soldVal = toNum(row.soldPrice);
    totalGmv += soldVal;
    totalReserveOnSold += toNum(row.reservePrice);
    platformFeeTotal += toNum(row.platformFeeInr);
    sellerPayoutsTotal += toNum(row.sellerPayoutInr);

    const candidate: AdminExtremeSale = {
      auctionId: row.auctionId,
      deviceId: row.deviceId,
      title: `${row.manufacturer} ${row.model}`,
      category: row.category,
      grade: row.grade,
      soldPriceInr: row.soldPrice!,
      reservePriceInr: row.reservePrice,
      sellerLabel: row.sellerName,
      buyerLabel: row.winningBuyerName,
    };

    if (!highestSold || soldVal > toNum(highestSold.soldPriceInr)) {
      highestSold = candidate;
    }
    if (!lowestSold || soldVal < toNum(lowestSold.soldPriceInr)) {
      lowestSold = candidate;
    }
  }

  const paidAddons = addons.filter((o) => o.mode !== "DECLINED" && o.status !== "DECLINED" && o.status !== "WAIVED");
  const addonRevenueTotal = paidAddons.reduce((sum, o) => sum + toNum(o.feeInr), 0);
  const eligibleDevices = devices.filter((d) =>
    ["LAPTOP", "DESKTOP", "SERVER", "MOBILE", "TABLET"].includes(d.category),
  );
  const uniqueAddonDevices = new Set(paidAddons.map((o) => o.deviceId));
  const eraseAttachmentPct =
    eligibleDevices.length > 0
      ? Math.round((uniqueAddonDevices.size / eligibleDevices.length) * 1000) / 10
      : 0;

  const sellThroughPct =
    closedRows.length > 0 ? Math.round((soldRows.length / closedRows.length) * 1000) / 10 : 0;
  const avgRecoveryPct =
    totalReserveOnSold > 0 ? Math.round((totalGmv / totalReserveOnSold) * 1000) / 10 : null;
  const avgSalePrice = soldRows.length > 0 ? totalGmv / soldRows.length : null;
  const avgBidsPerLot =
    auctionRows.length > 0 ? Math.round((allBidsNum.length / auctionRows.length) * 10) / 10 : 0;

  // Seller & Buyer aggregates (global platform health)
  const sellerUsers = users.filter((u) => ["INDIVIDUAL", "SELLER", "CORPORATE"].includes(u.role));
  const sellersIndividual = sellerUsers.filter((u) => u.role !== "CORPORATE").length;
  const sellersCorporate = sellerUsers.filter((u) => u.role === "CORPORATE").length;
  const sellersApproved = sellerUsers.filter((u) =>
    u.role === "CORPORATE"
      ? u.organization?.complianceStatus === "APPROVED"
      : u.seller?.kycStatus === "APPROVED",
  ).length;

  const buyerUsers = users.filter((u) => u.role === "BUYER" || u._count.bids > 0);
  const buyersFunded = buyerUsers.filter((u) => toNum(u.wallet?.balance) > 0).length;
  const buyersActiveBidders = buyerUsers.filter((u) => u._count.bids > 0).length;

  let walletTotalBal = 0;
  let walletHeldTotal = 0;
  for (const w of wallets) {
    walletTotalBal += toNum(w.balance);
    walletHeldTotal += toNum(w.heldBalance);
  }
  const walletAvailableTotal = Math.max(0, walletTotalBal - walletHeldTotal);

  const devicesAuthorized = devices.filter((d) =>
    ["AUTHORIZED", "ACTIVE", "LIVE", "SOLD"].includes(d.status),
  ).length;

  // Category realization breakdown
  const categories: AdminCategoryMetric[] = ALL_CATEGORIES.map((cat) => {
    const listedCount = devices.filter((d) => d.category === cat).length;
    const catSold = soldRows.filter((r) => r.category === cat);
    const prices = catSold.map((r) => toNum(r.soldPrice));
    const gmv = prices.reduce((s, p) => s + p, 0);
    return {
      category: cat,
      listedCount,
      soldCount: catSold.length,
      gmvInr: money(gmv),
      minSoldInr: prices.length > 0 ? money(Math.min(...prices)) : null,
      avgSoldInr: prices.length > 0 ? money(gmv / prices.length) : null,
      maxSoldInr: prices.length > 0 ? money(Math.max(...prices)) : null,
    };
  }).filter((c) => c.listedCount > 0 || c.soldCount > 0);

  // CYVRA ERASE commercial lift
  const certSold = soldRows.filter((r) => r.eraseCertified);
  const nonCertSold = soldRows.filter((r) => !r.eraseCertified);
  const certAvg =
    certSold.length > 0
      ? certSold.reduce((s, r) => s + toNum(r.soldPrice), 0) / certSold.length
      : null;
  const nonCertAvg =
    nonCertSold.length > 0
      ? nonCertSold.reduce((s, r) => s + toNum(r.soldPrice), 0) / nonCertSold.length
      : null;
  const liftPct =
    certAvg !== null && nonCertAvg !== null && nonCertAvg > 0
      ? Math.round(((certAvg - nonCertAvg) / nonCertAvg) * 1000) / 10
      : null;

  return {
    me: { email: me.email, role: me.role, adminKind: me.adminKind },
    range,
    financialsVisible,
    sla: {
      kycPending,
      compliancePending,
      devicesAwaiting,
      devicesRework,
      hubWipesPending,
      settlementsPending,
      walletsFrozen,
      allowlistPending,
      totalApprovalsPending: kycPending + compliancePending + devicesAwaiting,
    },
    kpis: {
      totalGmvInr: financialsVisible ? money(totalGmv) : null,
      soldCount: soldRows.length,
      liveAuctions: liveRows.length,
      closedAuctions: closedRows.length,
      unsoldCount: unsoldRows.length,
      sellThroughPct,
      avgRecoveryPct,
      avgSalePriceInr: avgSalePrice !== null ? money(avgSalePrice) : null,
      avgBidsPerLot,
      totalBidsPlaced: allBidsNum.length,
      highestBidInr: allBidsNum.length > 0 ? money(Math.max(...allBidsNum)) : null,
      lowestBidInr: allBidsNum.length > 0 ? money(Math.min(...allBidsNum)) : null,
      highestSold,
      lowestSold,
      platformFeeInr: financialsVisible ? money(platformFeeTotal) : null,
      addonRevenueInr: financialsVisible ? money(addonRevenueTotal) : null,
      totalRevenueInr: financialsVisible ? money(platformFeeTotal + addonRevenueTotal) : null,
      sellerPayoutsInr: financialsVisible ? money(sellerPayoutsTotal) : null,
      eraseAttachmentPct,
      sellersTotal: sellerUsers.length,
      sellersIndividual,
      sellersCorporate,
      sellersApproved,
      buyersTotal: buyerUsers.length,
      buyersFunded,
      buyersActiveBidders,
      walletAvailableTotalInr: financialsVisible ? money(walletAvailableTotal) : null,
      walletHeldTotalInr: financialsVisible ? money(walletHeldTotal) : null,
      devicesTotal: devices.length,
      devicesAuthorized,
    },
    categories,
    funnel: {
      registeredSellers: sellerUsers.length,
      verifiedSellers: sellersApproved,
      devicesListed: devices.length,
      devicesAuthorized,
      auctionsPublished: auctionRows.filter((a) => a.status !== "DRAFT").length,
      auctionsSold: soldRows.length,
    },
    eraseImpact: {
      certifiedSoldCount: certSold.length,
      certifiedAvgSoldInr: certAvg !== null ? money(certAvg) : null,
      nonCertifiedSoldCount: nonCertSold.length,
      nonCertifiedAvgSoldInr: nonCertAvg !== null ? money(nonCertAvg) : null,
      liftPct,
      selfRunOrders: paidAddons.filter((o) => o.mode === "SELF_RUN").length,
      hubOrders: paidAddons.filter((o) => o.mode === "MANAGED_HUB").length,
    },
    leaderboard: auctionRows.slice(0, 100),
  };
}

/** Master Row-and-Column Sellers Directory unifying Individual and Corporate sellers. */
export async function listSellersDirectory(filters?: {
  q?: string;
  type?: string;
  kyc?: string;
  status?: string;
  otp?: string;
}): Promise<AdminSellerRow[]> {
  const users = await prisma.user.findMany({
    where: { role: { in: ["INDIVIDUAL", "SELLER", "CORPORATE"] } },
    include: {
      seller: true,
      organization: true,
      wallet: { select: { balance: true, status: true } },
      devices: { select: { status: true } },
      deviceAddons: {
        where: { mode: { not: "DECLINED" } },
        select: { id: true },
      },
      auctionsAsSeller: {
        where: { status: "CLOSED", winningBidId: { not: null } },
        select: { currentHighestBid: true, sellerPayoutInr: true },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 2000,
  });

  const q = filters?.q?.trim().toLowerCase() ?? "";

  return users
    .map((u): AdminSellerRow => {
      const isCorp = u.role === "CORPORATE";
      const verificationStatus = isCorp
        ? (u.organization?.complianceStatus ?? "NOT_SUBMITTED")
        : (u.seller?.kycStatus ?? "NOT_SUBMITTED");

      const soldGmv = u.auctionsAsSeller.reduce((s, a) => s + toNum(a.currentHighestBid), 0);
      const sellerPayouts = u.auctionsAsSeller.reduce((s, a) => s + toNum(a.sellerPayoutInr), 0);

      return {
        userId: u.id,
        profileId: isCorp ? (u.organization?.id ?? null) : (u.seller?.id ?? null),
        profileKind: isCorp ? "CORPORATE" : "INDIVIDUAL",
        displayName: resolveUserDisplayName(u),
        businessName: isCorp ? (u.organization?.legalName ?? null) : (u.seller?.businessName ?? null),
        email: u.email,
        phone: u.phone,
        role: u.role,
        accountStatus: u.status,
        otpVerified: u.otpVerified,
        verificationStatus,
        panNumber: isCorp ? (u.organization?.panNumber ?? null) : (u.seller?.panNumber ?? null),
        gstNumber: isCorp ? (u.organization?.gstNumber ?? null) : null,
        aadhaarLast4: isCorp ? null : (u.seller?.aadhaarLast4 ?? null),
        bankIfsc: isCorp ? null : (u.seller?.bankIfsc ?? null),
        city: isCorp ? (u.organization?.city ?? null) : (u.seller?.city ?? null),
        state: isCorp ? (u.organization?.state ?? null) : (u.seller?.state ?? null),
        devicesTotal: u.devices.length,
        devicesDraftOrMedia: u.devices.filter((d) => ["DRAFT", "MEDIA_PENDING", "REWORK"].includes(d.status)).length,
        devicesAwaiting: u.devices.filter((d) => d.status === "AWAITING_VERIFICATION").length,
        devicesAuthorized: u.devices.filter((d) => ["AUTHORIZED", "ACTIVE"].includes(d.status)).length,
        devicesLive: u.devices.filter((d) => d.status === "LIVE").length,
        devicesSold: u.devices.filter((d) => d.status === "SOLD").length,
        eraseOrdersCount: u.deviceAddons.length,
        soldGmvInr: money(soldGmv),
        sellerPayoutsInr: money(sellerPayouts),
        walletBalanceInr: u.wallet?.balance.toString() ?? "0.00",
        walletStatus: u.wallet?.status ?? null,
        createdAt: u.createdAt.toISOString(),
      };
    })
    .filter((row) => {
      if (filters?.type && filters.type !== "ALL" && row.profileKind !== filters.type) return false;
      if (filters?.kyc && filters.kyc !== "ALL" && row.verificationStatus !== filters.kyc) return false;
      if (filters?.status && filters.status !== "ALL" && row.accountStatus !== filters.status) return false;
      if (filters?.otp === "VERIFIED" && !row.otpVerified) return false;
      if (filters?.otp === "UNVERIFIED" && row.otpVerified) return false;
      if (!q) return true;
      return [
        row.displayName,
        row.businessName,
        row.email,
        row.phone,
        row.panNumber,
        row.gstNumber,
        row.city,
        row.state,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
}

/** Micro 360-degree Seller Inspector including all single/CSV devices, KYC/bank details, and auctions. */
export async function getSellerDetail360(userId: string): Promise<AdminSellerDetail> {
  const u = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      seller: true,
      organization: true,
      wallet: { select: { balance: true, status: true } },
      devices: {
        include: {
          addons: { orderBy: { createdAt: "desc" }, take: 1 },
        },
        orderBy: { createdAt: "desc" },
      },
      deviceAddons: {
        where: { mode: { not: "DECLINED" } },
        select: { id: true },
      },
      auctionsAsSeller: {
        include: {
          device: {
            select: {
              category: true,
              manufacturer: true,
              model: true,
              serialNumber: true,
              grade: true,
              diagnosticVerified: true,
              eraseCertified: true,
            },
          },
          seller: {
            select: {
              email: true,
              role: true,
              seller: { select: { displayName: true, businessName: true } },
              organization: { select: { legalName: true } },
            },
          },
          bids: {
            select: {
              id: true,
              amount: true,
              bidderId: true,
              bidder: {
                select: {
                  email: true,
                  buyer: { select: { displayName: true, businessName: true } },
                  seller: { select: { displayName: true, businessName: true } },
                  organization: { select: { legalName: true } },
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!u) {
    throw new DomainError("SELLER_NOT_FOUND", "Seller account not found.", 404);
  }

  const isCorp = u.role === "CORPORATE";
  const auctions = u.auctionsAsSeller.map(buildAuctionRow);
  const soldRows = auctions.filter((a) => a.outcome === "SOLD");
  const soldGmv = soldRows.reduce((s, a) => s + toNum(a.soldPrice), 0);
  const sellerPayouts = soldRows.reduce((s, a) => s + toNum(a.sellerPayoutInr), 0);

  const summary: AdminSellerRow = {
    userId: u.id,
    profileId: isCorp ? (u.organization?.id ?? null) : (u.seller?.id ?? null),
    profileKind: isCorp ? "CORPORATE" : "INDIVIDUAL",
    displayName: resolveUserDisplayName(u),
    businessName: isCorp ? (u.organization?.legalName ?? null) : (u.seller?.businessName ?? null),
    email: u.email,
    phone: u.phone,
    role: u.role,
    accountStatus: u.status,
    otpVerified: u.otpVerified,
    verificationStatus: isCorp
      ? (u.organization?.complianceStatus ?? "NOT_SUBMITTED")
      : (u.seller?.kycStatus ?? "NOT_SUBMITTED"),
    panNumber: isCorp ? (u.organization?.panNumber ?? null) : (u.seller?.panNumber ?? null),
    gstNumber: isCorp ? (u.organization?.gstNumber ?? null) : null,
    aadhaarLast4: isCorp ? null : (u.seller?.aadhaarLast4 ?? null),
    bankIfsc: isCorp ? null : (u.seller?.bankIfsc ?? null),
    city: isCorp ? (u.organization?.city ?? null) : (u.seller?.city ?? null),
    state: isCorp ? (u.organization?.state ?? null) : (u.seller?.state ?? null),
    devicesTotal: u.devices.length,
    devicesDraftOrMedia: u.devices.filter((d) => ["DRAFT", "MEDIA_PENDING", "REWORK"].includes(d.status)).length,
    devicesAwaiting: u.devices.filter((d) => d.status === "AWAITING_VERIFICATION").length,
    devicesAuthorized: u.devices.filter((d) => ["AUTHORIZED", "ACTIVE"].includes(d.status)).length,
    devicesLive: u.devices.filter((d) => d.status === "LIVE").length,
    devicesSold: u.devices.filter((d) => d.status === "SOLD").length,
    eraseOrdersCount: u.deviceAddons.length,
    soldGmvInr: money(soldGmv),
    sellerPayoutsInr: money(sellerPayouts),
    walletBalanceInr: u.wallet?.balance.toString() ?? "0.00",
    walletStatus: u.wallet?.status ?? null,
    createdAt: u.createdAt.toISOString(),
  };

  return {
    summary,
    kycNotes: u.seller?.kycNotes ?? null,
    bankAccount: u.seller?.bankAccount ?? null,
    addressLine: isCorp ? (u.organization?.addressLine ?? null) : (u.seller?.addressLine ?? null),
    postalCode: isCorp ? (u.organization?.postalCode ?? null) : (u.seller?.postalCode ?? null),
    country: isCorp ? (u.organization?.country ?? null) : (u.seller?.country ?? null),
    devices: u.devices.map((d) => {
      const addon = d.addons[0];
      return {
        id: d.id,
        category: d.category,
        manufacturer: d.manufacturer,
        model: d.model,
        serialNumber: d.serialNumber,
        conditionNotes: d.conditionNotes,
        accessories: d.accessories,
        status: d.status,
        grade: d.grade,
        priceRangeMin: d.priceRangeMin?.toString() ?? null,
        priceRangeMax: d.priceRangeMax?.toString() ?? null,
        diagnosticVerified: d.diagnosticVerified,
        eraseCertified: d.eraseCertified,
        addonSummary: addon
          ? `${addon.product === "CYVRA_ERASE_LAPTOPS" ? "Windows" : "Android"} · ${addon.mode} (${addon.status})`
          : null,
        addonToken: addon?.activationToken ?? addon?.certificateRef ?? null,
        createdAt: d.createdAt.toISOString(),
      };
    }),
    auctions,
  };
}

/** Master Row-and-Column Buyers Directory (all BUYER accounts plus any bidding Individual/Corporate user). */
export async function listBuyersDirectory(filters?: {
  q?: string;
  wallet?: string;
  activity?: string;
  status?: string;
  otp?: string;
}): Promise<AdminBuyerRow[]> {
  const users = await prisma.user.findMany({
    where: {
      OR: [{ role: "BUYER" }, { bids: { some: {} } }],
    },
    include: {
      buyer: true,
      seller: { select: { displayName: true, businessName: true, city: true, state: true } },
      organization: { select: { legalName: true, gstNumber: true, city: true, state: true } },
      wallet: { select: { id: true, balance: true, heldBalance: true, status: true } },
      bids: {
        select: {
          id: true,
          amount: true,
          wonAuction: { select: { id: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 2000,
  });

  const q = filters?.q?.trim().toLowerCase() ?? "";

  return users
    .map((u): AdminBuyerRow => {
      const bal = toNum(u.wallet?.balance);
      const held = toNum(u.wallet?.heldBalance);
      const avail = Math.max(0, bal - held);
      const bidNums = u.bids.map((b) => toNum(b.amount));
      const wonBids = u.bids.filter((b) => Boolean(b.wonAuction));
      const totalSpend = wonBids.reduce((s, b) => s + toNum(b.amount), 0);

      return {
        userId: u.id,
        buyerProfileId: u.buyer?.id ?? null,
        displayName: resolveUserDisplayName(u),
        businessName: u.buyer?.businessName ?? u.organization?.legalName ?? u.seller?.businessName ?? null,
        email: u.email,
        phone: u.phone,
        role: u.role,
        accountStatus: u.status,
        otpVerified: u.otpVerified,
        gstNumber: u.buyer?.gstNumber ?? u.organization?.gstNumber ?? null,
        city: u.buyer?.city ?? u.organization?.city ?? u.seller?.city ?? null,
        state: u.buyer?.state ?? u.organization?.state ?? u.seller?.state ?? null,
        walletId: u.wallet?.id ?? null,
        walletAvailableInr: money(avail),
        walletHeldInr: money(held),
        walletBalanceInr: money(bal),
        walletStatus: u.wallet?.status ?? null,
        totalBids: u.bids.length,
        lowestBidInr: bidNums.length > 0 ? money(Math.min(...bidNums)) : null,
        highestBidInr: bidNums.length > 0 ? money(Math.max(...bidNums)) : null,
        lotsWon: wonBids.length,
        totalSpendInr: money(totalSpend),
        createdAt: u.createdAt.toISOString(),
      };
    })
    .filter((row) => {
      if (filters?.wallet === "FUNDED" && toNum(row.walletBalanceInr) <= 0) return false;
      if (filters?.wallet === "HELD" && toNum(row.walletHeldInr) <= 0) return false;
      if (filters?.wallet === "ZERO" && toNum(row.walletBalanceInr) > 0) return false;
      if (filters?.wallet === "FROZEN" && row.walletStatus !== "FROZEN") return false;
      if (filters?.activity === "WON" && row.lotsWon === 0) return false;
      if (filters?.activity === "ACTIVE" && row.totalBids === 0) return false;
      if (filters?.activity === "NONE" && row.totalBids > 0) return false;
      if (filters?.status && filters.status !== "ALL" && row.accountStatus !== filters.status) return false;
      if (filters?.otp === "VERIFIED" && !row.otpVerified) return false;
      if (filters?.otp === "UNVERIFIED" && row.otpVerified) return false;
      if (!q) return true;
      return [row.displayName, row.businessName, row.email, row.phone, row.gstNumber, row.city, row.state]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
}

/** Micro 360-degree Buyer Inspector with wallet ledger, full bid history, and won products. */
export async function getBuyerDetail360(userId: string): Promise<AdminBuyerDetail> {
  const u = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      buyer: true,
      seller: { select: { displayName: true, businessName: true, city: true, state: true, addressLine: true, postalCode: true, country: true } },
      organization: { select: { legalName: true, gstNumber: true, city: true, state: true, addressLine: true, postalCode: true, country: true } },
      wallet: {
        include: {
          txns: { orderBy: { createdAt: "desc" }, take: 25 },
        },
      },
      bids: {
        include: {
          wonAuction: { select: { id: true } },
          auction: {
            include: {
              device: {
                select: {
                  category: true,
                  manufacturer: true,
                  model: true,
                  serialNumber: true,
                  grade: true,
                  diagnosticVerified: true,
                  eraseCertified: true,
                },
              },
              seller: {
                select: {
                  email: true,
                  role: true,
                  seller: { select: { displayName: true, businessName: true } },
                  organization: { select: { legalName: true } },
                },
              },
              bids: {
                select: {
                  id: true,
                  amount: true,
                  bidderId: true,
                  bidder: {
                    select: {
                      email: true,
                      buyer: { select: { displayName: true, businessName: true } },
                      seller: { select: { displayName: true, businessName: true } },
                      organization: { select: { legalName: true } },
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 200,
      },
    },
  });

  if (!u) {
    throw new DomainError("BUYER_NOT_FOUND", "Buyer account not found.", 404);
  }

  const bal = toNum(u.wallet?.balance);
  const held = toNum(u.wallet?.heldBalance);
  const avail = Math.max(0, bal - held);
  const bidNums = u.bids.map((b) => toNum(b.amount));
  const wonBids = u.bids.filter((b) => Boolean(b.wonAuction));
  const totalSpend = wonBids.reduce((s, b) => s + toNum(b.amount), 0);

  const summary: AdminBuyerRow = {
    userId: u.id,
    buyerProfileId: u.buyer?.id ?? null,
    displayName: resolveUserDisplayName(u),
    businessName: u.buyer?.businessName ?? u.organization?.legalName ?? u.seller?.businessName ?? null,
    email: u.email,
    phone: u.phone,
    role: u.role,
    accountStatus: u.status,
    otpVerified: u.otpVerified,
    gstNumber: u.buyer?.gstNumber ?? u.organization?.gstNumber ?? null,
    city: u.buyer?.city ?? u.organization?.city ?? u.seller?.city ?? null,
    state: u.buyer?.state ?? u.organization?.state ?? u.seller?.state ?? null,
    walletId: u.wallet?.id ?? null,
    walletAvailableInr: money(avail),
    walletHeldInr: money(held),
    walletBalanceInr: money(bal),
    walletStatus: u.wallet?.status ?? null,
    totalBids: u.bids.length,
    lowestBidInr: bidNums.length > 0 ? money(Math.min(...bidNums)) : null,
    highestBidInr: bidNums.length > 0 ? money(Math.max(...bidNums)) : null,
    lotsWon: wonBids.length,
    totalSpendInr: money(totalSpend),
    createdAt: u.createdAt.toISOString(),
  };

  const wonAuctionMap = new Map<string, AdminAuctionIntelligenceRow>();
  for (const b of wonBids) {
    if (!wonAuctionMap.has(b.auction.id)) {
      wonAuctionMap.set(b.auction.id, buildAuctionRow(b.auction));
    }
  }

  return {
    summary,
    addressLine: u.buyer?.addressLine ?? u.organization?.addressLine ?? u.seller?.addressLine ?? null,
    postalCode: u.buyer?.postalCode ?? u.organization?.postalCode ?? u.seller?.postalCode ?? null,
    country: u.buyer?.country ?? u.organization?.country ?? u.seller?.country ?? null,
    recentTransactions: (u.wallet?.txns ?? []).map((tx) => ({
      id: tx.id,
      type: tx.type,
      amount: tx.amount.toString(),
      balanceAfter: tx.balanceAfter.toString(),
      reason: tx.reason,
      reference: tx.reference,
      createdAt: tx.createdAt.toISOString(),
    })),
    bids: u.bids.map((b) => {
      const isWon = Boolean(b.wonAuction);
      const isLeading =
        !isWon &&
        b.auction.status === "PUBLISHED" &&
        b.auction.currentHighestBidderId === u.id &&
        toNum(b.amount) === toNum(b.auction.currentHighestBid);
      return {
        bidId: b.id,
        auctionId: b.auction.id,
        deviceTitle: `${b.auction.device.manufacturer} ${b.auction.device.model}`,
        serialNumber: b.auction.device.serialNumber,
        sellerName: resolveUserDisplayName(b.auction.seller),
        reservePrice: b.auction.reservePrice.toString(),
        amount: b.amount.toString(),
        highestBid: b.auction.currentHighestBid?.toString() ?? null,
        auctionStatus: b.auction.status,
        outcome: isWon ? "WON" : isLeading ? "LEADING" : "OUTBID",
        createdAt: b.createdAt.toISOString(),
      };
    }),
    wonAuctions: Array.from(wonAuctionMap.values()),
  };
}

const updateStatusSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]),
});

/** Super Admin control to suspend or reactivate a seller/buyer account (revoking sessions on suspend). */
export async function updateUserAccountStatus(
  targetUserId: string,
  body: unknown,
  actorId: string,
) {
  await requireSuper(actorId);
  const { status } = updateStatusSchema.parse(body);

  if (targetUserId === actorId) {
    throw new DomainError("CANNOT_SUSPEND_SELF", "You cannot change your own account status.", 400);
  }

  const target = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!target) {
    throw new DomainError("USER_NOT_FOUND", "User not found.", 404);
  }
  if (target.role === "ADMIN" && target.adminKind === "SUPER") {
    throw AuthErrors.forbidden();
  }

  const updated = await prisma.user.update({
    where: { id: targetUserId },
    data: { status },
    select: { id: true, email: true, role: true, status: true },
  });

  if (status === "SUSPENDED") {
    await prisma.refreshToken.updateMany({
      where: { userId: targetUserId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  return updated;
}

/** Product-level auction floor and sold/lowest/highest bid intelligence feed. */
export async function listAuctionIntelligence(filters?: {
  q?: string;
  outcome?: string;
  category?: string;
  grade?: string;
  eraseOnly?: boolean;
}): Promise<AdminAuctionIntelligenceRow[]> {
  const auctions = await prisma.auction.findMany({
    include: {
      device: {
        select: {
          category: true,
          manufacturer: true,
          model: true,
          serialNumber: true,
          grade: true,
          diagnosticVerified: true,
          eraseCertified: true,
        },
      },
      seller: {
        select: {
          email: true,
          role: true,
          seller: { select: { displayName: true, businessName: true } },
          organization: { select: { legalName: true } },
        },
      },
      bids: {
        select: {
          id: true,
          amount: true,
          bidderId: true,
          bidder: {
            select: {
              email: true,
              buyer: { select: { displayName: true, businessName: true } },
              seller: { select: { displayName: true, businessName: true } },
              organization: { select: { legalName: true } },
            },
          },
        },
      },
    },
    orderBy: { updatedAt: "desc" },
    take: 1000,
  });

  const q = filters?.q?.trim().toLowerCase() ?? "";

  return auctions.map(buildAuctionRow).filter((row) => {
    if (filters?.outcome && filters.outcome !== "ALL") {
      if (filters.outcome === "SETTLED") {
        if (row.settlementStatus !== "SETTLED") return false;
      } else if (filters.outcome === "PENDING_SETTLEMENT") {
        if (row.outcome !== "SOLD" || row.settlementStatus !== "PENDING") return false;
      } else if (row.outcome !== filters.outcome) {
        return false;
      }
    }
    if (filters?.category && filters.category !== "ALL" && row.category !== filters.category) {
      return false;
    }
    if (filters?.grade && filters.grade !== "ALL" && row.grade !== filters.grade) {
      return false;
    }
    if (filters?.eraseOnly && !row.eraseCertified) return false;
    if (!q) return true;
    return [
      row.auctionId,
      row.manufacturer,
      row.model,
      row.serialNumber,
      row.sellerName,
      row.sellerEmail,
      row.winningBuyerName,
      row.winningBuyerEmail,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(q);
  });
}

/** Complete chronological Bid Ladder for a single auction (lowest opening bid to highest winning bid). */
export async function getAuctionBidLadder(auctionId: string): Promise<{
  auction: AdminAuctionIntelligenceRow;
  bids: AdminBidLadderItem[];
}> {
  const auction = await prisma.auction.findUnique({
    where: { id: auctionId },
    include: {
      device: {
        select: {
          category: true,
          manufacturer: true,
          model: true,
          serialNumber: true,
          grade: true,
          diagnosticVerified: true,
          eraseCertified: true,
        },
      },
      seller: {
        select: {
          email: true,
          role: true,
          seller: { select: { displayName: true, businessName: true } },
          organization: { select: { legalName: true } },
        },
      },
      bids: {
        include: {
          bidder: {
            select: {
              email: true,
              role: true,
              buyer: { select: { displayName: true, businessName: true } },
              seller: { select: { displayName: true, businessName: true } },
              organization: { select: { legalName: true } },
            },
          },
        },
        orderBy: [{ amount: "asc" }, { createdAt: "asc" }],
      },
    },
  });

  if (!auction) {
    throw new DomainError("AUCTION_NOT_FOUND", "Auction not found.", 404);
  }

  const summary = buildAuctionRow(auction);
  const highestNum =
    auction.bids.length > 0 ? Math.max(...auction.bids.map((b) => toNum(b.amount))) : 0;

  const ascending = auction.bids.map((b, idx) => {
    const prev = idx > 0 ? toNum(auction.bids[idx - 1]!.amount) : null;
    const cur = toNum(b.amount);
    const isWinning = auction.winningBidId === b.id;
    const isLeading =
      !isWinning &&
      auction.status === "PUBLISHED" &&
      cur === highestNum &&
      b.bidderId === auction.currentHighestBidderId;

    return {
      id: b.id,
      rank: auction.bids.length - idx,
      amount: b.amount.toString(),
      incrementFromPrev: prev !== null ? money(cur - prev) : null,
      bidderId: b.bidderId,
      bidderName: resolveUserDisplayName(b.bidder),
      bidderEmail: b.bidder.email,
      bidderRole: b.bidder.role,
      isWinning,
      isLeading,
      createdAt: b.createdAt.toISOString(),
    };
  });

  return {
    auction: summary,
    bids: ascending.reverse(),
  };
}

/** Complete seller-uploaded device directory with customer details for Accounts & Admin staff. */
export async function listStaffInventory(filters?: {
  q?: string;
  category?: string;
  status?: string;
}): Promise<StaffInventoryRow[]> {
  const devices = await prisma.device.findMany({
    include: {
      owner: {
        include: {
          seller: true,
          organization: true,
          wallet: { select: { balance: true } },
        },
      },
      addons: { orderBy: { createdAt: "desc" }, take: 1 },
      auction: {
        select: {
          id: true,
          status: true,
          reservePrice: true,
          currentHighestBid: true,
          settlementStatus: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 2000,
  });

  const q = filters?.q?.trim().toLowerCase() ?? "";

  return devices
    .map((d): StaffInventoryRow => {
      const isCorp = d.owner.role === "CORPORATE";
      const city = isCorp ? d.owner.organization?.city : d.owner.seller?.city;
      const state = isCorp ? d.owner.organization?.state : d.owner.seller?.state;
      const cityState = [city, state].filter(Boolean).join(", ") || null;
      const taxId = isCorp
        ? (d.owner.organization?.gstNumber ?? d.owner.organization?.panNumber ?? null)
        : (d.owner.seller?.panNumber ?? null);
      const addon = d.addons[0];

      return {
        deviceId: d.id,
        category: d.category,
        manufacturer: d.manufacturer,
        model: d.model,
        serialNumber: d.serialNumber,
        conditionNotes: d.conditionNotes,
        accessories: d.accessories,
        status: d.status,
        grade: d.grade,
        priceRangeMin: d.priceRangeMin?.toString() ?? null,
        priceRangeMax: d.priceRangeMax?.toString() ?? null,
        diagnosticVerified: d.diagnosticVerified,
        eraseCertified: d.eraseCertified,
        eraseAddonSummary: addon
          ? `${addon.product === "CYVRA_ERASE_LAPTOPS" ? "Windows" : "Android"} · ${addon.mode.replace("_", " ")}`
          : null,
        eraseAddonFeeInr: addon && addon.mode !== "DECLINED" ? addon.feeInr.toString() : null,
        eraseAddonStatus: addon?.status ?? null,
        customerUserId: d.owner.id,
        customerName: resolveUserDisplayName(d.owner),
        customerType: isCorp ? "CORPORATE" : "INDIVIDUAL",
        customerEmail: d.owner.email,
        customerPhone: d.owner.phone,
        customerCityState: cityState,
        customerTaxId: taxId,
        customerVerification: isCorp
          ? (d.owner.organization?.complianceStatus ?? "NOT_SUBMITTED")
          : (d.owner.seller?.kycStatus ?? "NOT_SUBMITTED"),
        customerWalletBalance: d.owner.wallet?.balance.toString() ?? "0.00",
        auctionId: d.auction?.id ?? null,
        auctionStatus: d.auction?.status ?? null,
        reservePrice: d.auction?.reservePrice.toString() ?? null,
        highestBid: d.auction?.currentHighestBid?.toString() ?? null,
        settlementStatus: d.auction?.settlementStatus ?? null,
        createdAt: d.createdAt.toISOString(),
      };
    })
    .filter((row) => {
      if (filters?.category && filters.category !== "ALL" && row.category !== filters.category) {
        return false;
      }
      if (filters?.status && filters.status !== "ALL" && row.status !== filters.status) {
        return false;
      }
      if (!q) return true;
      return [
        row.manufacturer,
        row.model,
        row.serialNumber,
        row.conditionNotes,
        row.accessories,
        row.customerName,
        row.customerEmail,
        row.customerPhone,
        row.customerTaxId,
        row.customerCityState,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
}

/** Authenticated buyer feed showing seller-uploaded devices with safe verified commercial seller details. */
export async function listBuyerDeviceFeed(filters?: {
  q?: string;
  category?: string;
  eraseOnly?: boolean;
}): Promise<BuyerDeviceFeedItem[]> {
  const devices = await prisma.device.findMany({
    where: {
      status: { not: "ARCHIVED" },
      owner: { status: "ACTIVE" },
    },
    include: {
      owner: {
        select: {
          email: true,
          role: true,
          seller: {
            select: {
              displayName: true,
              businessName: true,
              city: true,
              state: true,
              kycStatus: true,
            },
          },
          organization: {
            select: {
              legalName: true,
              gstNumber: true,
              city: true,
              state: true,
              complianceStatus: true,
            },
          },
        },
      },
      auction: {
        select: {
          id: true,
          status: true,
          reservePrice: true,
          currentHighestBid: true,
          bidIncrement: true,
          endTime: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 500,
  });

  const q = filters?.q?.trim().toLowerCase() ?? "";

  return devices
    .map((d): BuyerDeviceFeedItem => {
      const isCorp = d.owner.role === "CORPORATE";
      const sellerName = isCorp
        ? (d.owner.organization?.legalName ?? "Verified Enterprise Seller")
        : (d.owner.seller?.businessName || d.owner.seller?.displayName || "Registered Seller");

      return {
        deviceId: d.id,
        category: d.category,
        manufacturer: d.manufacturer,
        model: d.model,
        serialNumber: d.serialNumber,
        conditionNotes: d.conditionNotes,
        accessories: d.accessories,
        status: d.status,
        grade: d.grade,
        priceRangeMin: d.priceRangeMin?.toString() ?? null,
        priceRangeMax: d.priceRangeMax?.toString() ?? null,
        diagnosticVerified: d.diagnosticVerified,
        eraseCertified: d.eraseCertified,
        sellerName,
        sellerType: isCorp ? "Corporate Fleet" : "Individual Seller",
        sellerCity: isCorp ? (d.owner.organization?.city ?? null) : (d.owner.seller?.city ?? null),
        sellerState: isCorp ? (d.owner.organization?.state ?? null) : (d.owner.seller?.state ?? null),
        sellerVerified: isCorp
          ? d.owner.organization?.complianceStatus === "APPROVED"
          : d.owner.seller?.kycStatus === "APPROVED",
        sellerGstVerified: isCorp && Boolean(d.owner.organization?.gstNumber),
        auctionId: d.auction?.id ?? null,
        auctionStatus: d.auction?.status ?? null,
        reservePrice: d.auction?.reservePrice.toString() ?? null,
        currentHighestBid: d.auction?.currentHighestBid?.toString() ?? null,
        bidIncrement: d.auction?.bidIncrement.toString() ?? null,
        endTime: d.auction?.endTime.toISOString() ?? null,
        createdAt: d.createdAt.toISOString(),
      };
    })
    .filter((row) => {
      if (filters?.category && filters.category !== "ALL" && row.category !== filters.category) {
        return false;
      }
      if (filters?.eraseOnly && !row.eraseCertified) return false;
      if (!q) return true;
      return [
        row.manufacturer,
        row.model,
        row.serialNumber,
        row.conditionNotes,
        row.accessories,
        row.sellerName,
        row.sellerCity,
        row.sellerState,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
}
