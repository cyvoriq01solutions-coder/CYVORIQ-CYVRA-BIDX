import { Router } from "express";
import { requireAuth } from "../auth/middleware/require-auth.js";
import { requireRole } from "../auth/middleware/require-role.js";
import * as adminService from "./admin.service.js";
import * as adminIntelligence from "./admin-intelligence.service.js";

export const adminOpsRouter = Router();

adminOpsRouter.get(
  "/dashboard",
  requireAuth,
  requireRole("ADMIN", "ACCOUNTS"),
  async (req, res, next) => {
    try {
      res.status(200).json({ success: true, data: await adminService.getDashboard(req.user!.sub) });
    } catch (err) {
      next(err);
    }
  },
);

adminOpsRouter.get("/analytics", requireAuth, requireRole("ADMIN", "ACCOUNTS"), async (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      data: await adminIntelligence.getAnalytics(req.user!.sub, req.query.range as string | undefined),
    });
  } catch (err) {
    next(err);
  }
});

adminOpsRouter.get("/sellers", requireAuth, requireRole("ADMIN", "ACCOUNTS"), async (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      data: await adminIntelligence.listSellersDirectory({
        q: req.query.q as string | undefined,
        type: req.query.type as string | undefined,
        kyc: req.query.kyc as string | undefined,
        status: req.query.status as string | undefined,
        otp: req.query.otp as string | undefined,
      }),
    });
  } catch (err) {
    next(err);
  }
});

adminOpsRouter.get("/sellers/:userId", requireAuth, requireRole("ADMIN", "ACCOUNTS"), async (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      data: await adminIntelligence.getSellerDetail360(req.params.userId as string),
    });
  } catch (err) {
    next(err);
  }
});

adminOpsRouter.get("/buyers", requireAuth, requireRole("ADMIN", "ACCOUNTS"), async (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      data: await adminIntelligence.listBuyersDirectory({
        q: req.query.q as string | undefined,
        wallet: req.query.wallet as string | undefined,
        activity: req.query.activity as string | undefined,
        status: req.query.status as string | undefined,
        otp: req.query.otp as string | undefined,
      }),
    });
  } catch (err) {
    next(err);
  }
});

adminOpsRouter.get("/buyers/:userId", requireAuth, requireRole("ADMIN", "ACCOUNTS"), async (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      data: await adminIntelligence.getBuyerDetail360(req.params.userId as string),
    });
  } catch (err) {
    next(err);
  }
});

adminOpsRouter.patch("/users/:userId/status", requireAuth, requireRole("ADMIN"), async (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      data: await adminIntelligence.updateUserAccountStatus(
        req.params.userId as string,
        req.body,
        req.user!.sub,
      ),
    });
  } catch (err) {
    next(err);
  }
});

adminOpsRouter.get(
  "/auctions/intelligence",
  requireAuth,
  requireRole("ADMIN", "ACCOUNTS"),
  async (req, res, next) => {
    try {
      res.status(200).json({
        success: true,
        data: await adminIntelligence.listAuctionIntelligence({
          q: req.query.q as string | undefined,
          outcome: req.query.outcome as string | undefined,
          category: req.query.category as string | undefined,
          grade: req.query.grade as string | undefined,
          eraseOnly: req.query.eraseOnly === "true",
        }),
      });
    } catch (err) {
      next(err);
    }
  },
);

adminOpsRouter.get(
  "/auctions/:auctionId/bids",
  requireAuth,
  requireRole("ADMIN", "ACCOUNTS"),
  async (req, res, next) => {
    try {
      res.status(200).json({
        success: true,
        data: await adminIntelligence.getAuctionBidLadder(req.params.auctionId as string),
      });
    } catch (err) {
      next(err);
    }
  },
);

adminOpsRouter.get("/inventory", requireAuth, requireRole("ADMIN", "ACCOUNTS"), async (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      data: await adminIntelligence.listStaffInventory({
        q: req.query.q as string | undefined,
        category: req.query.category as string | undefined,
        status: req.query.status as string | undefined,
      }),
    });
  } catch (err) {
    next(err);
  }
});

adminOpsRouter.get("/allowlist", requireAuth, requireRole("ADMIN"), async (req, res, next) => {
  try {
    await adminService.requireSuper(req.user!.sub);
    res.status(200).json({ success: true, data: await adminService.listAllowlist() });
  } catch (err) {
    next(err);
  }
});

adminOpsRouter.post("/allowlist", requireAuth, requireRole("ADMIN"), async (req, res, next) => {
  try {
    await adminService.requireSuper(req.user!.sub);
    res.status(201).json({ success: true, data: await adminService.upsertAllowlist(req.body, req.user!.sub) });
  } catch (err) {
    next(err);
  }
});

adminOpsRouter.delete("/allowlist/:id", requireAuth, requireRole("ADMIN"), async (req, res, next) => {
  try {
    await adminService.requireSuper(req.user!.sub);
    await adminService.deleteAllowlist(req.params.id as string);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

adminOpsRouter.get("/reports/:reportKey", requireAuth, requireRole("ADMIN", "ACCOUNTS"), async (req, res, next) => {
  try {
    res.status(200).json({ success: true, data: await adminService.getReport(req.params.reportKey as string) });
  } catch (err) {
    next(err);
  }
});

adminOpsRouter.get("/reports", requireAuth, requireRole("ADMIN", "ACCOUNTS"), (_req, res) => {
  res.status(200).json({ success: true, data: adminService.REPORT_CATALOG });
});
