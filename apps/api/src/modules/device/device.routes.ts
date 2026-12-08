import { Router } from "express";
import { loadEvidenceBytes } from "../../worker/storage.js";
import * as addonService from "../addons/addon.service.js";
import * as adminIntelligence from "../admin/admin-intelligence.service.js";
import * as deviceService from "./device.service.js";
import {
  addDeviceImageSchema,
  addEvidenceSchema,
  batchCreateDevicesSchema,
  createDeviceSchema,
  reviewDeviceSchema,
  updateDeviceSchema,
} from "./device.validation.js";
import { requireAuth } from "../auth/middleware/require-auth.js";
import { requireRole } from "../auth/middleware/require-role.js";

export const deviceRouter = Router();

deviceRouter.post(
  "/",
  requireAuth,
  requireRole("INDIVIDUAL", "SELLER", "CORPORATE"),
  async (req, res, next) => {
    try {
      const input = createDeviceSchema.parse(req.body);
      const device = await deviceService.createDevice(req.user!.sub, req.user!.role, input);
      res.status(201).json({ success: true, data: device });
    } catch (err) {
      next(err);
    }
  },
);

deviceRouter.post("/batch", requireAuth, requireRole("INDIVIDUAL", "SELLER", "CORPORATE"), async (req, res, next) => {
  try {
    const input = batchCreateDevicesSchema.parse(req.body);
    const data = await deviceService.createBatchDevices(req.user!.sub, req.user!.role, input.devices);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

deviceRouter.post("/batch/addons", requireAuth, requireRole("INDIVIDUAL", "SELLER", "CORPORATE"), async (req, res, next) => {
  try {
    const input = addonService.batchAddonSchema.parse(req.body);
    const data = await addonService.selectBatchAddons(req.user!.sub, input);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

deviceRouter.post("/:deviceId/addons", requireAuth, requireRole("INDIVIDUAL", "SELLER", "CORPORATE"), async (req, res, next) => {
  try {
    const input = addonService.selectAddonSchema.parse(req.body);
    const data = await addonService.selectDeviceAddon(req.params.deviceId as string, req.user!.sub, input);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

deviceRouter.get("/buyer-feed", requireAuth, async (req, res, next) => {
  try {
    const data = await adminIntelligence.listBuyerDeviceFeed({
      q: req.query.q as string | undefined,
      category: req.query.category as string | undefined,
      eraseOnly: req.query.eraseOnly === "true",
    });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

deviceRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const devices = await deviceService.listOwnDevices(req.user!.sub);
    res.status(200).json({ success: true, data: devices });
  } catch (err) {
    next(err);
  }
});

deviceRouter.get(
  "/admin/verification-queue",
  requireAuth,
  requireRole("ADMIN"),
  async (_req, res, next) => {
    try {
      const queue = await deviceService.listVerificationQueue();
      res.status(200).json({ success: true, data: queue });
    } catch (err) {
      next(err);
    }
  },
);

deviceRouter.get("/:deviceId", requireAuth, async (req, res, next) => {
  try {
    const device = await deviceService.getDevice(
      req.params.deviceId as string,
      req.user!.sub,
      req.user!.role,
    );
    res.status(200).json({ success: true, data: device });
  } catch (err) {
    next(err);
  }
});

deviceRouter.patch("/:deviceId", requireAuth, async (req, res, next) => {
  try {
    const input = updateDeviceSchema.parse(req.body);
    const device = await deviceService.updateDevice(
      req.params.deviceId as string,
      req.user!.sub,
      input,
    );
    res.status(200).json({ success: true, data: device });
  } catch (err) {
    next(err);
  }
});

deviceRouter.post("/:deviceId/activate", requireAuth, async (req, res, next) => {
  try {
    const device = await deviceService.activateDevice(
      req.params.deviceId as string,
      req.user!.sub,
    );
    res.status(200).json({ success: true, data: device });
  } catch (err) {
    next(err);
  }
});

deviceRouter.post("/:deviceId/submit-verification", requireAuth, async (req, res, next) => {
  try {
    const device = await deviceService.submitForVerification(
      req.params.deviceId as string,
      req.user!.sub,
    );
    res.status(200).json({ success: true, data: device });
  } catch (err) {
    next(err);
  }
});

deviceRouter.post(
  "/:deviceId/review",
  requireAuth,
  requireRole("ADMIN"),
  async (req, res, next) => {
    try {
      const input = reviewDeviceSchema.parse(req.body);
      const device = await deviceService.reviewDevice(
        req.params.deviceId as string,
        req.user!.sub,
        input,
      );
      res.status(200).json({ success: true, data: device });
    } catch (err) {
      next(err);
    }
  },
);

deviceRouter.post("/:deviceId/images", requireAuth, async (req, res, next) => {
  try {
    const input = addDeviceImageSchema.parse(req.body);
    const image = await deviceService.addImage(
      req.params.deviceId as string,
      req.user!.sub,
      input,
    );
    res.status(201).json({ success: true, data: image });
  } catch (err) {
    next(err);
  }
});

deviceRouter.get("/:deviceId/images", requireAuth, async (req, res, next) => {
  try {
    const images = await deviceService.listImages(
      req.params.deviceId as string,
      req.user!.sub,
      req.user!.role,
    );
    res.status(200).json({ success: true, data: images });
  } catch (err) {
    next(err);
  }
});

deviceRouter.delete("/:deviceId/images/:imageId", requireAuth, async (req, res, next) => {
  try {
    await deviceService.removeImage(
      req.params.deviceId as string,
      req.params.imageId as string,
      req.user!.sub,
    );
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

deviceRouter.post("/:deviceId/evidence", requireAuth, async (req, res, next) => {
  try {
    const input = addEvidenceSchema.parse(req.body);
    const evidence = await deviceService.addEvidence(
      req.params.deviceId as string,
      req.user!.sub,
      input,
      req.user!.role,
    );
    res.status(201).json({ success: true, data: evidence });
  } catch (err) {
    next(err);
  }
});

deviceRouter.get("/:deviceId/evidence", requireAuth, async (req, res, next) => {
  try {
    const evidence = await deviceService.listEvidence(
      req.params.deviceId as string,
      req.user!.sub,
      req.user!.role,
    );
    res.status(200).json({ success: true, data: evidence });
  } catch (err) {
    next(err);
  }
});

deviceRouter.get("/:deviceId/evidence/:evidenceId/content", requireAuth, async (req, res, next) => {
  try {
    const row = await deviceService.getEvidenceContent(
      req.params.deviceId as string,
      req.params.evidenceId as string,
      req.user!.sub,
      req.user!.role,
    );
    if (row.url && !row.dataBase64 && !row.r2Key) {
      res.status(200).json({ success: true, data: { url: row.url, contentType: row.contentType } });
      return;
    }
    const bytes = await loadEvidenceBytes(row);
    if (!bytes) {
      res.status(404).json({
        success: false,
        error: { code: "EVIDENCE_EMPTY", message: "No file content stored." },
      });
      return;
    }
    res.setHeader("Content-Type", row.contentType);
    res.setHeader("Content-Disposition", `inline; filename="${row.fileName}"`);
    res.send(Buffer.from(bytes));
  } catch (err) {
    next(err);
  }
});
