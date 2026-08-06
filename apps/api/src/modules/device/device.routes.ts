import { Router } from "express";
import * as deviceService from "./device.service.js";
import { addDeviceImageSchema, createDeviceSchema, updateDeviceSchema } from "./device.validation.js";
import { requireAuth } from "../auth/middleware/require-auth.js";
import { requireRole } from "../auth/middleware/require-role.js";

export const deviceRouter = Router();

deviceRouter.post("/", requireAuth, requireRole("SELLER", "CORPORATE"), async (req, res, next) => {
  try {
    const input = createDeviceSchema.parse(req.body);
    const device = await deviceService.createDevice(req.user!.sub, req.user!.role, input);
    res.status(201).json({ success: true, data: device });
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

deviceRouter.get("/:deviceId", requireAuth, async (req, res, next) => {
  try {
    const device = await deviceService.getDevice(
      req.params.deviceId as string,
      req.user!.sub,
      req.user!.role
    );
    res.status(200).json({ success: true, data: device });
  } catch (err) {
    next(err);
  }
});

deviceRouter.patch("/:deviceId", requireAuth, async (req, res, next) => {
  try {
    const input = updateDeviceSchema.parse(req.body);
    const device = await deviceService.updateDevice(req.params.deviceId as string, req.user!.sub, input);
    res.status(200).json({ success: true, data: device });
  } catch (err) {
    next(err);
  }
});

deviceRouter.post("/:deviceId/activate", requireAuth, async (req, res, next) => {
  try {
    const device = await deviceService.activateDevice(req.params.deviceId as string, req.user!.sub);
    res.status(200).json({ success: true, data: device });
  } catch (err) {
    next(err);
  }
});

deviceRouter.post("/:deviceId/images", requireAuth, async (req, res, next) => {
  try {
    const input = addDeviceImageSchema.parse(req.body);
    const image = await deviceService.addImage(req.params.deviceId as string, req.user!.sub, input);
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
      req.user!.role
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
      req.user!.sub
    );
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
