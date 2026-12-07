import type { DeviceGrade, UserRole } from "../../generated/prisma/client.js";
import { prisma } from "../../db.js";
import { DomainError } from "../../shared/domain-error.js";
import { AuctionErrors } from "./auction.errors.js";
import type { CreateAuctionInput } from "./auction.validation.js";

function certGrade(grade: DeviceGrade | null): string {
  switch (grade) {
    case "A_PLUS":
      return "A+";
    case "A":
      return "A";
    case "B":
      return "B";
    case "C":
      return "C";
    case "SCRAP":
      return "D";
    default:
      return "Pending";
  }
}

const catalogInclude = {
  device: { include: { images: true, evidence: true } },
} as const;

function toPublicLot(auction: {
  id: string;
  status: string;
  reservePrice: { toString(): string };
  currentHighestBid: { toString(): string } | null;
  bidIncrement: { toString(): string };
  startTime: Date;
  endTime: Date;
  device: {
    id: string;
    category: string;
    manufacturer: string;
    model: string;
    serialNumber: string | null;
    conditionNotes: string | null;
    accessories: string | null;
    grade: DeviceGrade | null;
    priceRangeMin: { toString(): string } | null;
    priceRangeMax: { toString(): string } | null;
    images: Array<{ id: string; url: string; label: string | null }>;
    evidence: Array<{ id: string; type: string; fileName: string; url: string | null; label: string | null }>;
  };
}) {
  const videos = auction.device.evidence
    .filter((e) => e.type === "VIDEO" && e.url)
    .map((e) => ({ id: e.id, url: e.url, label: e.label, fileName: e.fileName }));
  return {
    id: auction.id,
    status: auction.status,
    reservePrice: auction.reservePrice.toString(),
    currentHighestBid: auction.currentHighestBid?.toString() ?? null,
    bidIncrement: auction.bidIncrement.toString(),
    startTime: auction.startTime.toISOString(),
    endTime: auction.endTime.toISOString(),
    device: {
      id: auction.device.id,
      category: auction.device.category,
      manufacturer: auction.device.manufacturer,
      model: auction.device.model,
      serialNumber: auction.device.serialNumber,
      conditionNotes: auction.device.conditionNotes,
      accessories: auction.device.accessories,
      grade: auction.device.grade,
      certGrade: certGrade(auction.device.grade),
      diagnosticVerified: Boolean((auction.device as { diagnosticVerified?: boolean }).diagnosticVerified),
      eraseCertified: Boolean((auction.device as { eraseCertified?: boolean }).eraseCertified),
      priceRangeMin: auction.device.priceRangeMin?.toString() ?? null,
      priceRangeMax: auction.device.priceRangeMax?.toString() ?? null,
      images: auction.device.images,
      videos,
      evidence: auction.device.evidence.map((e) => ({
        id: e.id,
        type: e.type,
        reportKind: (e as { reportKind?: string }).reportKind ?? "GENERAL_AUDIT",
        fileName: e.fileName,
        url: e.url,
        label: e.label,
        certificateRef: (e as { certificateRef?: string | null }).certificateRef ?? null,
      })),
    },
  };
}

export async function listPublicCatalog() {
  const rows = await prisma.auction.findMany({
    where: { status: "PUBLISHED" },
    include: catalogInclude,
    orderBy: { endTime: "asc" },
  });
  return rows.map(toPublicLot);
}

export async function getPublicLot(auctionId: string) {
  const auction = await prisma.auction.findUnique({
    where: { id: auctionId },
    include: catalogInclude,
  });
  if (!auction || auction.status === "DRAFT") throw AuctionErrors.notFound();
  return toPublicLot(auction);
}

export async function createAuction(
  sellerId: string,
  sellerRole: UserRole,
  input: CreateAuctionInput
) {
  const device = await prisma.device.findUnique({ where: { id: input.deviceId } });
  if (!device || device.ownerId !== sellerId) {
    throw AuctionErrors.deviceNotOwned();
  }
  if (device.status !== "ACTIVE" && device.status !== "AUTHORIZED") {
    throw AuctionErrors.deviceNotActive();
  }

  const existing = await prisma.auction.findUnique({ where: { deviceId: input.deviceId } });
  if (existing) {
    throw AuctionErrors.deviceAlreadyHasAuction();
  }

  return prisma.auction.create({
    data: {
      deviceId: input.deviceId,
      sellerId,
      reservePrice: input.reservePrice,
      bidIncrement: input.bidIncrement ?? 100,
      startTime: new Date(input.startTime),
      endTime: new Date(input.endTime),
    },
  });
}

export async function publishAuction(auctionId: string, sellerId: string) {
  const auction = await prisma.auction.findUnique({ where: { id: auctionId } });
  if (!auction) throw AuctionErrors.notFound();
  if (auction.sellerId !== sellerId) throw AuctionErrors.notSeller();
  if (auction.status !== "DRAFT") throw AuctionErrors.notDraft();

  return prisma.auction.update({ where: { id: auctionId }, data: { status: "PUBLISHED" } });
}

export async function getAuction(auctionId: string, requestingUserId: string) {
  const auction = await prisma.auction.findUnique({ where: { id: auctionId } });
  if (!auction) throw AuctionErrors.notFound();
  if (auction.status === "DRAFT" && auction.sellerId !== requestingUserId) {
    throw AuctionErrors.notFound(); // don't reveal draft auctions to non-owners
  }
  return auction;
}

export async function listPublishedAuctions() {
  return prisma.auction.findMany({
    where: { status: { in: ["PUBLISHED", "CLOSED"] } },
    orderBy: { endTime: "asc" },
  });
}

// The one correctness-critical function in this module. Wrapped in a
// transaction that first acquires a row lock (raw SQL - Prisma has no
// typed FOR UPDATE support) purely to serialize concurrent bids on the
// SAME auction; the lock's return value is discarded, and every actual
// read/write after it goes through Prisma's normal typed API.
export async function placeBid(
  auctionId: string,
  bidderId: string,
  bidderRole: UserRole,
  amount: number
) {
  if (bidderRole !== "BUYER" && bidderRole !== "INDIVIDUAL") {
    throw AuctionErrors.wrongRoleForBidding();
  }

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM auctions WHERE id = ${auctionId} FOR UPDATE`;

    const auction = await tx.auction.findUnique({ where: { id: auctionId } });
    if (!auction) throw AuctionErrors.notFound();
    if (auction.status !== "PUBLISHED") throw AuctionErrors.notPublished();
    if (new Date() > auction.endTime) throw AuctionErrors.ended();
    if (auction.sellerId === bidderId) throw AuctionErrors.sellerCannotBid();

    const currentHighest = auction.currentHighestBid ? auction.currentHighestBid.toNumber() : null;
    const minimumValid =
      currentHighest !== null
        ? currentHighest + auction.bidIncrement.toNumber()
        : auction.reservePrice.toNumber();

    if (amount < minimumValid) {
      throw AuctionErrors.bidTooLow(minimumValid.toFixed(2));
    }

    const previousLeaderId = auction.currentHighestBidderId;
    const previousHighest = currentHighest ?? 0;

    let bidderWallet = await tx.wallet.findUnique({ where: { userId: bidderId } });
    if (!bidderWallet) {
      bidderWallet = await tx.wallet.create({ data: { userId: bidderId } });
    }
    if (bidderWallet.status === "FROZEN") {
      throw new DomainError("WALLET_FROZEN", "Your wallet is frozen and cannot place bids.", 409);
    }

    const currentHeld = Number(bidderWallet.heldBalance);
    const additionalHoldNeeded = previousLeaderId === bidderId ? amount - previousHighest : amount;
    const available = Number(bidderWallet.balance) - currentHeld;
    if (available < additionalHoldNeeded) {
      throw new DomainError(
        "WALLET_INSUFFICIENT",
        `Insufficient available wallet balance. Need ₹${additionalHoldNeeded.toFixed(2)} additional balance (available ₹${Math.max(0, available).toFixed(2)}). Request CYVRA Accounts credit before bidding.`,
        409,
      );
    }

    if (previousLeaderId && previousLeaderId !== bidderId && previousHighest > 0) {
      const prevWallet = await tx.wallet.findUnique({ where: { userId: previousLeaderId } });
      if (prevWallet) {
        await tx.wallet.update({
          where: { id: prevWallet.id },
          data: { heldBalance: Math.max(0, Number(prevWallet.heldBalance) - previousHighest) },
        });
      }
    }

    await tx.wallet.update({
      where: { id: bidderWallet.id },
      data: { heldBalance: currentHeld + additionalHoldNeeded },
    });

    const bid = await tx.bid.create({ data: { auctionId, bidderId, amount } });
    await tx.auction.update({
      where: { id: auctionId },
      data: { currentHighestBid: amount, currentHighestBidderId: bidderId },
    });

    return bid;
  });
}

export async function listBids(auctionId: string) {
  const exists = await prisma.auction.findUnique({ where: { id: auctionId } });
  if (!exists) throw AuctionErrors.notFound();
  return prisma.bid.findMany({ where: { auctionId }, orderBy: { createdAt: "desc" } });
}

// Closing is an explicit action, not an automatic timer - there's no
// background job scheduler in this build yet (documented gap, same as
// no WebSockets). A seller or admin calls this once endTime has passed.
export async function closeAuction(
  auctionId: string,
  requestingUserId: string,
  requestingRole: UserRole
) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM auctions WHERE id = ${auctionId} FOR UPDATE`;

    const auction = await tx.auction.findUnique({ where: { id: auctionId } });
    if (!auction) throw AuctionErrors.notFound();
    if (auction.sellerId !== requestingUserId && requestingRole !== "ADMIN") {
      throw AuctionErrors.notSeller();
    }
    if (auction.status === "CLOSED") throw AuctionErrors.alreadyClosed();
    if (auction.status !== "PUBLISHED") throw AuctionErrors.notPublished();
    if (new Date() < auction.endTime && requestingRole !== "ADMIN") throw AuctionErrors.notYetEnded();

    let winningBidId: string | null = null;
    if (auction.currentHighestBidderId && auction.currentHighestBid) {
      const winningBid = await tx.bid.findFirst({
        where: {
          auctionId,
          bidderId: auction.currentHighestBidderId,
          amount: auction.currentHighestBid,
        },
        orderBy: { createdAt: "desc" },
      });
      winningBidId = winningBid?.id ?? null;
    }

    return tx.auction.update({
      where: { id: auctionId },
      data: {
        status: "CLOSED",
        winningBidId,
        ...(!winningBidId ? { settlementStatus: "WAIVED" } : {}),
      },
    });
  });
}

/** Closes all PUBLISHED auctions whose endTime has already passed. */
export async function closeExpiredAuctions(): Promise<number> {
  const expired = await prisma.auction.findMany({
    where: { status: "PUBLISHED", endTime: { lte: new Date() } },
    select: { id: true, currentHighestBidderId: true, currentHighestBid: true },
  });
  let closed = 0;
  for (const a of expired) {
    let winningBidId: string | null = null;
    if (a.currentHighestBidderId && a.currentHighestBid) {
      const bid = await prisma.bid.findFirst({
        where: {
          auctionId: a.id,
          bidderId: a.currentHighestBidderId,
          amount: a.currentHighestBid,
        },
        orderBy: { createdAt: "desc" },
      });
      winningBidId = bid?.id ?? null;
    }
    await prisma.auction.update({
      where: { id: a.id },
      data: {
        status: "CLOSED",
        winningBidId,
        ...(!winningBidId ? { settlementStatus: "WAIVED" } : {}),
      },
    });
    closed += 1;
  }
  return closed;
}

/** Captures winning bidder hold, deducts deferred CYVRA ERASE fees, and credits seller wallet. */
export async function settleAuction(auctionId: string, actorId: string) {
  const auction = await prisma.auction.findUnique({
    where: { id: auctionId },
    include: {
      winningBid: true,
      device: {
        include: {
          addons: {
            where: {
              billingType: "DEDUCT_AT_SETTLEMENT",
              status: { in: ["TOKEN_ISSUED", "HUB_SCHEDULED", "CERTIFICATE_RECEIVED"] },
            },
          },
        },
      },
    },
  });
  if (!auction) throw new DomainError("AUCTION_NOT_FOUND", "Auction not found.", 404);
  if (auction.status !== "CLOSED") {
    throw new DomainError("AUCTION_NOT_CLOSED", "Close the auction before settling.", 409);
  }
  if (auction.settlementStatus === "SETTLED") {
    throw new DomainError("AUCTION_ALREADY_SETTLED", "Auction is already settled.", 409);
  }
  if (!auction.winningBid) {
    return prisma.auction.update({
      where: { id: auctionId },
      data: { settlementStatus: "WAIVED", settledAt: new Date() },
    });
  }

  const winningAmount = Number(auction.winningBid.amount);
  const addonFee = auction.device.addons.reduce((sum, a) => sum + Number(a.feeInr), 0);
  const netPayout = Math.max(0, winningAmount - addonFee);

  const settled = await prisma.$transaction(async (tx) => {
    let buyerWallet = await tx.wallet.findUnique({ where: { userId: auction.winningBid!.bidderId } });
    if (!buyerWallet) {
      buyerWallet = await tx.wallet.create({ data: { userId: auction.winningBid!.bidderId } });
    }
    const nextBuyerBal = Number(buyerWallet.balance) - winningAmount;
    const nextBuyerHold = Math.max(0, Number(buyerWallet.heldBalance) - winningAmount);
    if (nextBuyerBal < 0) {
      throw new DomainError("BUYER_WALLET_INSUFFICIENT", "Winning bidder has insufficient balance.", 409);
    }

    await tx.wallet.update({
      where: { id: buyerWallet.id },
      data: { balance: nextBuyerBal, heldBalance: nextBuyerHold },
    });
    await tx.walletTransaction.create({
      data: {
        walletId: buyerWallet.id,
        type: "DEBIT",
        amount: winningAmount,
        balanceAfter: nextBuyerBal,
        reason: `Auction settlement (${auction.device.manufacturer} ${auction.device.model})`,
        reference: auction.id,
        createdById: actorId,
      },
    });

    let sellerWallet = await tx.wallet.findUnique({ where: { userId: auction.sellerId } });
    if (!sellerWallet) {
      sellerWallet = await tx.wallet.create({ data: { userId: auction.sellerId } });
    }
    const nextSellerBal = Number(sellerWallet.balance) + netPayout;
    await tx.wallet.update({
      where: { id: sellerWallet.id },
      data: { balance: nextSellerBal },
    });
    await tx.walletTransaction.create({
      data: {
        walletId: sellerWallet.id,
        type: "CREDIT",
        amount: netPayout,
        balanceAfter: nextSellerBal,
        reason:
          addonFee > 0
            ? `Auction proceeds minus ₹${addonFee.toFixed(2)} CYVRA ERASE add-on`
            : `Auction proceeds (${auction.device.manufacturer} ${auction.device.model})`,
        reference: auction.id,
        createdById: actorId,
      },
    });

    for (const addon of auction.device.addons) {
      await tx.deviceAddonOrder.update({
        where: { id: addon.id },
        data: { status: "SETTLED" },
      });
    }

    await tx.device.update({
      where: { id: auction.deviceId },
      data: { status: "SOLD" },
    });

    return tx.auction.update({
      where: { id: auctionId },
      data: {
        settlementStatus: "SETTLED",
        settledAt: new Date(),
        platformFeeInr: 0,
        addonFeeInr: addonFee,
        sellerPayoutInr: netPayout,
      },
    });
  });

  return settled;
}
