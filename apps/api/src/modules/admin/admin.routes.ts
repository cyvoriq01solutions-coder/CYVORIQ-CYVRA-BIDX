import { Router } from "express";
import { requireAuth } from "../auth/middleware/require-auth.js";
import { requireRole } from "../auth/middleware/require-role.js";
import * as adminService from "./admin.service.js";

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
