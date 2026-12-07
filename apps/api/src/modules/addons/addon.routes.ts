import { Router } from "express";
import * as addonService from "./addon.service.js";

export const eraseWebhookRouter = Router();

eraseWebhookRouter.post("/webhook", async (req, res, next) => {
  try {
    const rawBody = JSON.stringify(req.body ?? {});
    const ok = await addonService.verifyWebhookSignature(
      rawBody,
      req.header("X-Cyvra-Signature"),
      process.env.ERASE_WEBHOOK_SECRET,
    );
    if (!ok) {
      res.status(401).json({
        success: false,
        error: { code: "INVALID_SIGNATURE", message: "Invalid webhook signature." },
      });
      return;
    }
    const data = await addonService.ingestEraseCertificate(
      addonService.eraseWebhookSchema.parse(req.body),
    );
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});
