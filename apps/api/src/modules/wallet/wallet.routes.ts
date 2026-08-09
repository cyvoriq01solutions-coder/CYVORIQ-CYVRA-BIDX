import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../db.js";
import { DomainError } from "../../shared/domain-error.js";
import { requireAuth } from "../auth/middleware/require-auth.js";
import { requireRole } from "../auth/middleware/require-role.js";

export const walletRouter = Router();

const adjustSchema = z.object({
  userId: z.string().uuid().optional(),
  email: z.string().email().optional(),
  type: z.enum(["CREDIT", "DEBIT"]),
  amount: z.coerce.number().positive(),
  reason: z.string().min(3).max(300),
  reference: z.string().max(120).optional(),
}).refine((v) => Boolean(v.userId || v.email), {
  message: "Provide userId or email",
});

async function serializeWallet(walletId: string) {
  const wallet = await prisma.wallet.findUniqueOrThrow({
    where: { id: walletId },
    include: {
      user: { select: { id: true, email: true, role: true } },
      txns: { orderBy: { createdAt: "desc" }, take: 50 },
    },
  });
  return {
    id: wallet.id,
    userId: wallet.userId,
    balance: wallet.balance.toString(),
    currency: wallet.currency,
    status: wallet.status,
    user: wallet.user,
    transactions: wallet.txns.map((t) => ({
      id: t.id,
      type: t.type,
      amount: t.amount.toString(),
      balanceAfter: t.balanceAfter.toString(),
      reason: t.reason,
      reference: t.reference,
      createdById: t.createdById,
      createdAt: t.createdAt.toISOString(),
    })),
  };
}

async function ensureWallet(userId: string) {
  const existing = await prisma.wallet.findUnique({ where: { userId } });
  if (existing) return existing;
  return prisma.wallet.create({ data: { userId } });
}

walletRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const wallet = await ensureWallet(req.user!.sub);
    res.status(200).json({ success: true, data: await serializeWallet(wallet.id) });
  } catch (err) {
    next(err);
  }
});

walletRouter.get(
  "/",
  requireAuth,
  requireRole("ADMIN", "ACCOUNTS"),
  async (_req, res, next) => {
    try {
      const wallets = await prisma.wallet.findMany({
        include: { user: { select: { id: true, email: true, role: true } } },
        orderBy: { updatedAt: "desc" },
      });
      res.status(200).json({
        success: true,
        data: wallets.map((w) => ({
          id: w.id,
          userId: w.userId,
          balance: w.balance.toString(),
          currency: w.currency,
          status: w.status,
          user: w.user,
        })),
      });
    } catch (err) {
      next(err);
    }
  },
);

walletRouter.get(
  "/:walletId",
  requireAuth,
  requireRole("ADMIN", "ACCOUNTS"),
  async (req, res, next) => {
    try {
      res.status(200).json({
        success: true,
        data: await serializeWallet(req.params.walletId as string),
      });
    } catch (err) {
      next(err);
    }
  },
);

walletRouter.post(
  "/adjust",
  requireAuth,
  requireRole("ADMIN", "ACCOUNTS"),
  async (req, res, next) => {
    try {
      const input = adjustSchema.parse(req.body);
      const user = input.userId
        ? await prisma.user.findUnique({ where: { id: input.userId } })
        : await prisma.user.findUnique({ where: { email: input.email! } });
      if (!user) {
        throw new DomainError("WALLET_USER_NOT_FOUND", "User not found.", 404);
      }

      const wallet = await ensureWallet(user.id);
      if (wallet.status === "FROZEN") {
        throw new DomainError("WALLET_FROZEN", "Wallet is frozen.", 409);
      }

      const amount = input.amount;
      const current = Number(wallet.balance);
      const nextBalance =
        input.type === "CREDIT" ? current + amount : current - amount;
      if (nextBalance < 0) {
        throw new DomainError("WALLET_INSUFFICIENT", "Insufficient wallet balance.", 409);
      }

      const updated = await prisma.$transaction(async (tx) => {
        const w = await tx.wallet.update({
          where: { id: wallet.id },
          data: { balance: nextBalance },
        });
        await tx.walletTransaction.create({
          data: {
            walletId: wallet.id,
            type: input.type,
            amount,
            balanceAfter: nextBalance,
            reason: input.reason,
            reference: input.reference,
            createdById: req.user!.sub,
          },
        });
        return w;
      });

      res.status(200).json({
        success: true,
        data: await serializeWallet(updated.id),
      });
    } catch (err) {
      next(err);
    }
  },
);

walletRouter.post(
  "/:walletId/freeze",
  requireAuth,
  requireRole("ADMIN", "ACCOUNTS"),
  async (req, res, next) => {
    try {
      const w = await prisma.wallet.update({
        where: { id: req.params.walletId as string },
        data: { status: "FROZEN" },
      });
      res.status(200).json({
        success: true,
        data: await serializeWallet(w.id),
      });
    } catch (err) {
      next(err);
    }
  },
);

walletRouter.post(
  "/:walletId/unfreeze",
  requireAuth,
  requireRole("ADMIN", "ACCOUNTS"),
  async (req, res, next) => {
    try {
      const w = await prisma.wallet.update({
        where: { id: req.params.walletId as string },
        data: { status: "ACTIVE" },
      });
      res.status(200).json({
        success: true,
        data: await serializeWallet(w.id),
      });
    } catch (err) {
      next(err);
    }
  },
);
