import { Router } from "express";
import { requireAuth } from "../auth/middleware/require-auth.js";
import { requireRole } from "../auth/middleware/require-role.js";
import * as walletService from "./wallet.service.js";

export const walletRouter = Router();

walletRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const wallet = await walletService.ensureWallet(req.user!.sub);
    res.status(200).json({ success: true, data: await walletService.serializeWallet(wallet.id) });
  } catch (err) {
    next(err);
  }
});

walletRouter.get("/", requireAuth, requireRole("ADMIN", "ACCOUNTS"), async (_req, res, next) => {
  try {
    res.status(200).json({ success: true, data: await walletService.listWallets() });
  } catch (err) {
    next(err);
  }
});

walletRouter.get("/:walletId", requireAuth, requireRole("ADMIN", "ACCOUNTS"), async (req, res, next) => {
  try {
    res.status(200).json({ success: true, data: await walletService.serializeWallet(req.params.walletId as string) });
  } catch (err) {
    next(err);
  }
});

walletRouter.post("/adjust", requireAuth, requireRole("ADMIN", "ACCOUNTS"), async (req, res, next) => {
  try {
    const input = walletService.adjustWalletSchema.parse(req.body);
    res.status(200).json({ success: true, data: await walletService.adjustWallet(input, req.user!.sub) });
  } catch (err) {
    next(err);
  }
});

walletRouter.post("/:walletId/freeze", requireAuth, requireRole("ADMIN", "ACCOUNTS"), async (req, res, next) => {
  try {
    res.status(200).json({ success: true, data: await walletService.setWalletStatus(req.params.walletId as string, "FROZEN") });
  } catch (err) {
    next(err);
  }
});

walletRouter.post("/:walletId/unfreeze", requireAuth, requireRole("ADMIN", "ACCOUNTS"), async (req, res, next) => {
  try {
    res.status(200).json({ success: true, data: await walletService.setWalletStatus(req.params.walletId as string, "ACTIVE") });
  } catch (err) {
    next(err);
  }
});
