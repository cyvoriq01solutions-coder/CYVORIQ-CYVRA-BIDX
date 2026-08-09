import { Router } from "express";
import * as deviceService from "./device.service.js";
import {
  addDeviceImageSchema,
  addEvidenceSchema,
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
    if (row.url && !row.dataBase64) {
      res.status(200).json({ success: true, data: { url: row.url, contentType: row.contentType } });
      return;
    }
    if (!row.dataBase64) {
      res.status(404).json({
        success: false,
        error: { code: "EVIDENCE_EMPTY", message: "No file content stored." },
      });
      return;
    }
    const buf = Buffer.from(row.dataBase64, "base64");
    res.setHeader("Content-Type", row.contentType);
    res.setHeader("Content-Disposition", `inline; filename="${row.fileName}"`);
    res.send(buf);
  } catch (err) {
    next(err);
  }
});
