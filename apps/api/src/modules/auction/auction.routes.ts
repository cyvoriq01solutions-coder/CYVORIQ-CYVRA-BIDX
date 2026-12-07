import { Router } from "express";
import * as auctionService from "./auction.service.js";
import { createAuctionSchema, placeBidSchema } from "./auction.validation.js";
import { requireAuth } from "../auth/middleware/require-auth.js";
import { requireRole } from "../auth/middleware/require-role.js";

export const auctionRouter = Router();

auctionRouter.get("/catalog", async (_req, res, next) => {
  try {
    res.status(200).json({ success: true, data: await auctionService.listPublicCatalog() });
  } catch (err) {
    next(err);
  }
});

auctionRouter.get("/catalog/:auctionId", async (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      data: await auctionService.getPublicLot(req.params.auctionId as string),
    });
  } catch (err) {
    next(err);
  }
});

auctionRouter.post("/", requireAuth, requireRole("INDIVIDUAL", "SELLER", "CORPORATE"), async (req, res, next) => {
  try {
    const input = createAuctionSchema.parse(req.body);
    const auction = await auctionService.createAuction(req.user!.sub, req.user!.role, input);
    res.status(201).json({ success: true, data: auction });
  } catch (err) {
    next(err);
  }
});

auctionRouter.get("/", requireAuth, async (_req, res, next) => {
  try {
    const auctions = await auctionService.listPublishedAuctions();
    res.status(200).json({ success: true, data: auctions });
  } catch (err) {
    next(err);
  }
});

auctionRouter.get("/:auctionId", requireAuth, async (req, res, next) => {
  try {
    const auction = await auctionService.getAuction(req.params.auctionId as string, req.user!.sub);
    res.status(200).json({ success: true, data: auction });
  } catch (err) {
    next(err);
  }
});

auctionRouter.post("/:auctionId/publish", requireAuth, async (req, res, next) => {
  try {
    const auction = await auctionService.publishAuction(req.params.auctionId as string, req.user!.sub);
    res.status(200).json({ success: true, data: auction });
  } catch (err) {
    next(err);
  }
});

auctionRouter.post("/:auctionId/bids", requireAuth, async (req, res, next) => {
  try {
    const input = placeBidSchema.parse(req.body);
    const bid = await auctionService.placeBid(
      req.params.auctionId as string,
      req.user!.sub,
      req.user!.role,
      input.amount
    );
    res.status(201).json({ success: true, data: bid });
  } catch (err) {
    next(err);
  }
});

auctionRouter.get("/:auctionId/bids", requireAuth, async (req, res, next) => {
  try {
    const bids = await auctionService.listBids(req.params.auctionId as string);
    res.status(200).json({ success: true, data: bids });
  } catch (err) {
    next(err);
  }
});

auctionRouter.post("/:auctionId/close", requireAuth, async (req, res, next) => {
  try {
    const auction = await auctionService.closeAuction(
      req.params.auctionId as string,
      req.user!.sub,
      req.user!.role
    );
    res.status(200).json({ success: true, data: auction });
  } catch (err) {
    next(err);
  }
});

auctionRouter.post("/:auctionId/settle", requireAuth, requireRole("ADMIN", "ACCOUNTS"), async (req, res, next) => {
  try {
    const settled = await auctionService.settleAuction(
      req.params.auctionId as string,
      req.user!.sub
    );
    res.status(200).json({ success: true, data: settled });
  } catch (err) {
    next(err);
  }
});
