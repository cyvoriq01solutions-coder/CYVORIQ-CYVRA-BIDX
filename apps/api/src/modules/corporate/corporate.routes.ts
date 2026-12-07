import { Router } from "express";
import * as corporateService from "./corporate.service.js";
import { createOrganizationSchema, updateOrganizationSchema } from "./corporate.validation.js";
import { requireAuth } from "../auth/middleware/require-auth.js";
import { requireRole } from "../auth/middleware/require-role.js";

export const corporateRouter = Router();

// ---- Self-service ----

corporateRouter.post("/", requireAuth, requireRole("CORPORATE"), async (req, res, next) => {
  try {
    const input = createOrganizationSchema.parse(req.body);
    const org = await corporateService.createOrganization(req.user!.sub, req.user!.role, input);
    res.status(201).json({ success: true, data: org });
  } catch (err) {
    next(err);
  }
});

corporateRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const org = await corporateService.getOwnProfile(req.user!.sub);
    res.status(200).json({ success: true, data: org });
  } catch (err) {
    next(err);
  }
});

corporateRouter.patch("/me", requireAuth, async (req, res, next) => {
  try {
    const input = updateOrganizationSchema.parse(req.body);
    const org = await corporateService.updateOwnProfile(req.user!.sub, input);
    res.status(200).json({ success: true, data: org });
  } catch (err) {
    next(err);
  }
});

corporateRouter.post("/me/compliance/submit", requireAuth, async (req, res, next) => {
  try {
    const org = await corporateService.submitCompliance(req.user!.sub);
    res.status(200).json({ success: true, data: org });
  } catch (err) {
    next(err);
  }
});

// ---- Admin (compliance review + lookup) ----

corporateRouter.get("/admin/pending", requireAuth, requireRole("ADMIN"), async (_req, res, next) => {
  try {
    res.status(200).json({ success: true, data: await corporateService.listPendingCompliance() });
  } catch (err) {
    next(err);
  }
});

corporateRouter.get("/:organizationId", requireAuth, requireRole("ADMIN"), async (req, res, next) => {
  try {
    const org = await corporateService.getOrganizationById(req.params.organizationId as string);
    res.status(200).json({ success: true, data: org });
  } catch (err) {
    next(err);
  }
});

corporateRouter.post(
  "/:organizationId/compliance/approve",
  requireAuth,
  requireRole("ADMIN"),
  async (req, res, next) => {
    try {
      const org = await corporateService.approveCompliance(req.params.organizationId as string);
      res.status(200).json({ success: true, data: org });
    } catch (err) {
      next(err);
    }
  }
);

corporateRouter.post(
  "/:organizationId/compliance/reject",
  requireAuth,
  requireRole("ADMIN"),
  async (req, res, next) => {
    try {
      const org = await corporateService.rejectCompliance(req.params.organizationId as string);
      res.status(200).json({ success: true, data: org });
    } catch (err) {
      next(err);
    }
  }
);
