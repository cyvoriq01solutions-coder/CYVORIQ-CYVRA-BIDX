import { z } from "zod";
import { prisma } from "../../db.js";
import { DomainError } from "../../shared/domain-error.js";

export const adjustWalletSchema = z
  .object({
    userId: z.string().uuid().optional(),
    email: z.string().email().optional(),
    type: z.enum(["CREDIT", "DEBIT"]),
    amount: z.coerce.number().positive(),
    reason: z.string().min(3).max(300),
    reference: z.string().max(120).optional(),
  })
  .refine((v) => Boolean(v.userId || v.email), {
    message: "Provide userId or email",
  });

export type AdjustWalletInput = z.infer<typeof adjustWalletSchema>;

export async function serializeWallet(walletId: string) {
  const wallet = await prisma.wallet.findUniqueOrThrow({
    where: { id: walletId },
    include: {
      user: { select: { id: true, email: true, role: true } },
      txns: { orderBy: { createdAt: "desc" }, take: 50 },
    },
  });
  const available = Math.max(0, Number(wallet.balance) - Number(wallet.heldBalance));
  return {
    id: wallet.id,
    userId: wallet.userId,
    balance: wallet.balance.toString(),
    heldBalance: wallet.heldBalance.toString(),
    availableBalance: available.toFixed(2),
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

export async function ensureWallet(userId: string) {
  const existing = await prisma.wallet.findUnique({ where: { userId } });
  if (existing) return existing;
  return prisma.wallet.create({ data: { userId } });
}

export async function listWallets() {
  const wallets = await prisma.wallet.findMany({
    include: { user: { select: { id: true, email: true, role: true } } },
    orderBy: { updatedAt: "desc" },
  });
  return wallets.map((w) => {
    const available = Math.max(0, Number(w.balance) - Number(w.heldBalance));
    return {
      id: w.id,
      userId: w.userId,
      balance: w.balance.toString(),
      heldBalance: w.heldBalance.toString(),
      availableBalance: available.toFixed(2),
      currency: w.currency,
      status: w.status,
      user: w.user,
    };
  });
}

export async function adjustWallet(input: AdjustWalletInput, createdById: string) {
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
  const available = current - Number(wallet.heldBalance);
  if (input.type === "DEBIT" && available < amount) {
    throw new DomainError(
      "WALLET_INSUFFICIENT",
      "Insufficient available wallet balance (funds may be held on active bids).",
      409,
    );
  }
  const nextBalance = input.type === "CREDIT" ? current + amount : current - amount;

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
        createdById,
      },
    });
    return w;
  });

  return serializeWallet(updated.id);
}

export async function setWalletStatus(walletId: string, status: "ACTIVE" | "FROZEN") {
  const w = await prisma.wallet.update({
    where: { id: walletId },
    data: { status },
  });
  return serializeWallet(w.id);
}
