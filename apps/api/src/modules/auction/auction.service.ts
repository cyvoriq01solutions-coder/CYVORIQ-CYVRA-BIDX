import type { DeviceGrade, UserRole } from "../../generated/prisma/client.js";
import { prisma } from "../../db.js";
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
      priceRangeMin: auction.device.priceRangeMin?.toString() ?? null,
      priceRangeMax: auction.device.priceRangeMax?.toString() ?? null,
      images: auction.device.images,
      videos,
      evidence: auction.device.evidence.map((e) => ({
        id: e.id,
        type: e.type,
        fileName: e.fileName,
        url: e.url,
        label: e.label,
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
    if (new Date() < auction.endTime) throw AuctionErrors.notYetEnded();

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
      data: { status: "CLOSED", winningBidId },
    });
  });
}
