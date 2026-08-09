import { Router } from "express";
import rateLimit from "express-rate-limit";
import * as authService from "./auth.service.js";
import {
  loginSchema,
  refreshSchema,
  registerSchema,
  verifyOtpStubSchema,
} from "./auth.validation.js";
import { requireAuth } from "./middleware/require-auth.js";

export const authRouter = Router();

const authAttemptLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { code: "AUTH_RATE_LIMITED", message: "Too many attempts. Try again later." },
  },
});

authRouter.post("/register", authAttemptLimiter, async (req, res, next) => {
  try {
    const input = registerSchema.parse(req.body);
    const result = await authService.register(input);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/login", authAttemptLimiter, async (req, res, next) => {
  try {
    const input = loginSchema.parse(req.body);
    const result = await authService.login(input);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/refresh", async (req, res, next) => {
  try {
    const input = refreshSchema.parse(req.body);
    const result = await authService.refresh(input.refreshToken);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/logout", async (req, res, next) => {
  try {
    const input = refreshSchema.parse(req.body);
    await authService.logout(input.refreshToken);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

authRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const profile = await authService.getProfile(req.user!.sub);
    res.status(200).json({ success: true, data: profile });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/otp/verify", requireAuth, authAttemptLimiter, async (req, res, next) => {
  try {
    const input = verifyOtpStubSchema.parse(req.body);
    const profile = await authService.verifyOtpStub(req.user!.sub, input.code);
    res.status(200).json({ success: true, data: profile });
  } catch (err) {
    next(err);
  }
});
