import { Router } from "express";
import { prisma } from "../../db.js";
import { DomainError } from "../../shared/domain-error.js";
import { requireAuth } from "../auth/middleware/require-auth.js";
import { requireRole } from "../auth/middleware/require-role.js";
import { adminAllowlistSchema } from "../auth/auth.validation.js";
import { AuthErrors } from "../auth/auth.errors.js";

export const adminOpsRouter = Router();

const STAFF_DOMAINS = ["cyvoriq.in", "cyvoriq.com"];

async function requireSuper(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.role !== "ADMIN" || user.adminKind !== "SUPER") {
    throw AuthErrors.forbidden();
  }
  return user;
}

adminOpsRouter.get(
  "/dashboard",
  requireAuth,
  requireRole("ADMIN", "ACCOUNTS"),
  async (req, res, next) => {
    try {
      const me = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.sub } });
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
      ]);

      res.status(200).json({
        success: true,
        data: {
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
            cyvoriqApprovalsPending: kycPending + devicesAwaiting,
          },
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

adminOpsRouter.get(
  "/allowlist",
  requireAuth,
  requireRole("ADMIN"),
  async (req, res, next) => {
    try {
      await requireSuper(req.user!.sub);
      const rows = await prisma.adminAllowlist.findMany({ orderBy: { createdAt: "desc" } });
      res.status(200).json({ success: true, data: rows });
    } catch (err) {
      next(err);
    }
  },
);

adminOpsRouter.post(
  "/allowlist",
  requireAuth,
  requireRole("ADMIN"),
  async (req, res, next) => {
    try {
      await requireSuper(req.user!.sub);
      const input = adminAllowlistSchema.parse(req.body);
      const email = input.email.trim().toLowerCase();
      const domain = email.split("@")[1] ?? "";
      if (!STAFF_DOMAINS.includes(domain)) {
        throw AuthErrors.adminDomainRequired();
      }
      const row = await prisma.adminAllowlist.upsert({
        where: { email },
        create: {
          email,
          adminKind: input.adminKind,
          notes: input.notes,
          createdById: req.user!.sub,
        },
        update: {
          adminKind: input.adminKind,
          notes: input.notes,
          createdById: req.user!.sub,
          claimedAt: null,
        },
      });
      res.status(201).json({ success: true, data: row });
    } catch (err) {
      next(err);
    }
  },
);

adminOpsRouter.delete(
  "/allowlist/:id",
  requireAuth,
  requireRole("ADMIN"),
  async (req, res, next) => {
    try {
      await requireSuper(req.user!.sub);
      await prisma.adminAllowlist.delete({ where: { id: req.params.id as string } });
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
);

adminOpsRouter.get(
  "/reports/:reportKey",
  requireAuth,
  requireRole("ADMIN", "ACCOUNTS"),
  async (req, res, next) => {
    try {
      const key = req.params.reportKey as string;
      const generatedAt = new Date().toISOString();

      if (key === "kyc-pending") {
        const rows = await prisma.seller.findMany({
          where: { kycStatus: "PENDING" },
          include: { user: { select: { email: true, createdAt: true } } },
          orderBy: { updatedAt: "desc" },
        });
        res.status(200).json({
          success: true,
          data: {
            key,
            title: "KYC pending approvals",
            generatedAt,
            columns: ["sellerId", "displayName", "email", "pan", "updatedAt"],
            rows: rows.map((r) => [
              r.id,
              r.displayName,
              r.user.email,
              r.panNumber ?? "",
              r.updatedAt.toISOString(),
            ]),
          },
        });
        return;
      }

      if (key === "verification-queue") {
        const rows = await prisma.device.findMany({
          where: { status: { in: ["AWAITING_VERIFICATION", "REWORK"] } },
          include: {
            owner: { select: { email: true } },
            _count: { select: { evidence: true } },
          },
          orderBy: { updatedAt: "desc" },
        });
        res.status(200).json({
          success: true,
          data: {
            key,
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
          },
        });
        return;
      }

      if (key === "users-summary") {
        const rows = await prisma.user.findMany({
          where: { role: { in: ["INDIVIDUAL", "BUYER", "SELLER", "CORPORATE"] } },
          orderBy: { createdAt: "desc" },
          take: 5000,
        });
        res.status(200).json({
          success: true,
          data: {
            key,
            title: "Registered users summary",
            generatedAt,
            columns: ["userId", "email", "role", "status", "otpVerified", "createdAt"],
            rows: rows.map((r) => [
              r.id,
              r.email,
              r.role,
              r.status,
              String(r.otpVerified),
              r.createdAt.toISOString(),
            ]),
          },
        });
        return;
      }

      if (key === "wallets") {
        const rows = await prisma.wallet.findMany({
          include: { user: { select: { email: true, role: true } } },
          orderBy: { updatedAt: "desc" },
        });
        res.status(200).json({
          success: true,
          data: {
            key,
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
          },
        });
        return;
      }

      if (key === "auctions") {
        const rows = await prisma.auction.findMany({ orderBy: { endTime: "desc" }, take: 2000 });
        res.status(200).json({
          success: true,
          data: {
            key,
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
          },
        });
        return;
      }

      if (key === "evidence-activity") {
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
        res.status(200).json({
          success: true,
          data: {
            key,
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
          },
        });
        return;
      }

      throw new DomainError("REPORT_UNKNOWN", `Unknown report: ${key}`, 404);
    } catch (err) {
      next(err);
    }
  },
);

adminOpsRouter.get(
  "/reports",
  requireAuth,
  requireRole("ADMIN", "ACCOUNTS"),
  async (_req, res) => {
    res.status(200).json({
      success: true,
      data: [
        { key: "kyc-pending", title: "KYC pending approvals", audience: "TECH / SUPER" },
        { key: "verification-queue", title: "Device verification queue", audience: "TECH / SUPER" },
        { key: "evidence-activity", title: "Evidence upload activity", audience: "TECH / SUPER" },
        { key: "users-summary", title: "Registered users summary", audience: "SUPER" },
        { key: "wallets", title: "Wallet balances (pre-escrow)", audience: "ACCOUNTS / SUPER" },
        { key: "auctions", title: "Auctions overview", audience: "SUPER / TECH" },
      ],
    });
  },
);
