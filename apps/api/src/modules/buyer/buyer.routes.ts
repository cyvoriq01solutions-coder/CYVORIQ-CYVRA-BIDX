import { Router } from "express";
import * as buyerService from "./buyer.service.js";
import { createBuyerSchema, updateBuyerSchema } from "./buyer.validation.js";
import { requireAuth } from "../auth/middleware/require-auth.js";
import { requireRole } from "../auth/middleware/require-role.js";

export const buyerRouter = Router();

buyerRouter.post("/", requireAuth, requireRole("BUYER", "INDIVIDUAL"), async (req, res, next) => {
  try {
    const input = createBuyerSchema.parse(req.body);
    const buyer = await buyerService.createBuyer(req.user!.sub, req.user!.role, input);
    res.status(201).json({ success: true, data: buyer });
  } catch (err) {
    next(err);
  }
});

buyerRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const buyer = await buyerService.getOwnProfile(req.user!.sub);
    res.status(200).json({ success: true, data: buyer });
  } catch (err) {
    next(err);
  }
});

buyerRouter.patch("/me", requireAuth, async (req, res, next) => {
  try {
    const input = updateBuyerSchema.parse(req.body);
    const buyer = await buyerService.updateOwnProfile(req.user!.sub, input);
    res.status(200).json({ success: true, data: buyer });
  } catch (err) {
    next(err);
  }
});

buyerRouter.get("/:buyerId", requireAuth, requireRole("ADMIN"), async (req, res, next) => {
  try {
    const buyer = await buyerService.getBuyerById(req.params.buyerId as string);
    res.status(200).json({ success: true, data: buyer });
  } catch (err) {
    next(err);
  }
});
