import { Router } from "express";
import { requireAuth } from "../auth/middleware/require-auth.js";
import { requireRole } from "../auth/middleware/require-role.js";
import * as pricingService from "./pricing.service.js";

export const pricingRouter = Router();

pricingRouter.get("/grades", async (_req, res, next) => {
  try {
    res.status(200).json({ success: true, data: await pricingService.listGradeRanges() });
  } catch (err) {
    next(err);
  }
});

pricingRouter.put("/grades", requireAuth, requireRole("ADMIN"), async (req, res, next) => {
  try {
    const input = pricingService.upsertGradeSchema.parse(req.body);
    res.status(200).json({ success: true, data: await pricingService.upsertGradeRange(input) });
  } catch (err) {
    next(err);
  }
});
