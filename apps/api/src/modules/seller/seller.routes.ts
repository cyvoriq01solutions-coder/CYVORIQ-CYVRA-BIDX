import { Router } from "express";
import * as sellerService from "./seller.service.js";
import { createSellerSchema, rejectKycSchema, updateSellerSchema } from "./seller.validation.js";
import { requireAuth } from "../auth/middleware/require-auth.js";
import { requireRole } from "../auth/middleware/require-role.js";

export const sellerRouter = Router();

sellerRouter.post(
  "/",
  requireAuth,
  requireRole("INDIVIDUAL", "SELLER", "CORPORATE"),
  async (req, res, next) => {
    try {
      const input = createSellerSchema.parse(req.body);
      const seller = await sellerService.createSeller(req.user!.sub, req.user!.role, input);
      res.status(201).json({ success: true, data: seller });
    } catch (err) {
      next(err);
    }
  },
);

sellerRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const seller = await sellerService.getOwnProfile(req.user!.sub);
    res.status(200).json({ success: true, data: seller });
  } catch (err) {
    next(err);
  }
});

sellerRouter.patch("/me", requireAuth, async (req, res, next) => {
  try {
    const input = updateSellerSchema.parse(req.body);
    const seller = await sellerService.updateOwnProfile(req.user!.sub, input);
    res.status(200).json({ success: true, data: seller });
  } catch (err) {
    next(err);
  }
});

sellerRouter.post("/me/kyc/submit", requireAuth, async (req, res, next) => {
  try {
    const seller = await sellerService.submitKyc(req.user!.sub);
    res.status(200).json({ success: true, data: seller });
  } catch (err) {
    next(err);
  }
});

sellerRouter.get("/admin/pending", requireAuth, requireRole("ADMIN"), async (_req, res, next) => {
  try {
    const list = await sellerService.listPendingKyc();
    res.status(200).json({ success: true, data: list });
  } catch (err) {
    next(err);
  }
});

sellerRouter.get("/:sellerId", requireAuth, requireRole("ADMIN"), async (req, res, next) => {
  try {
    const seller = await sellerService.getSellerById(req.params.sellerId as string);
    res.status(200).json({ success: true, data: seller });
  } catch (err) {
    next(err);
  }
});

sellerRouter.post(
  "/:sellerId/kyc/approve",
  requireAuth,
  requireRole("ADMIN"),
  async (req, res, next) => {
    try {
      const seller = await sellerService.approveKyc(req.params.sellerId as string);
      res.status(200).json({ success: true, data: seller });
    } catch (err) {
      next(err);
    }
  },
);

sellerRouter.post(
  "/:sellerId/kyc/reject",
  requireAuth,
  requireRole("ADMIN"),
  async (req, res, next) => {
    try {
      const input = rejectKycSchema.parse(req.body ?? {});
      const seller = await sellerService.rejectKyc(req.params.sellerId as string, input.notes);
      res.status(200).json({ success: true, data: seller });
    } catch (err) {
      next(err);
    }
  },
);
