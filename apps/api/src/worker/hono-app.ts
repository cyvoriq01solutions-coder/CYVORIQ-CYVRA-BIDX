import { Buffer } from "node:buffer";
import { Hono, type MiddlewareHandler } from "hono";
import { cors } from "hono/cors";
import type { UserRole } from "../generated/prisma/client.js";
import { resolveCorsOrigins } from "../cors-origins.js";
import { prisma, tryGetPrisma } from "../db.js";
import { toErrorPayload } from "../http/error-payload.js";
import * as addonService from "../modules/addons/addon.service.js";
import * as adminService from "../modules/admin/admin.service.js";
import * as adminIntelligence from "../modules/admin/admin-intelligence.service.js";
import * as auctionService from "../modules/auction/auction.service.js";
import { createAuctionSchema, placeBidSchema } from "../modules/auction/auction.validation.js";
import { loadEvidenceBytes } from "./storage.js";
import { AuthErrors } from "../modules/auth/auth.errors.js";
import * as authService from "../modules/auth/auth.service.js";
import {
  forgotPasswordSchema,
  loginSchema,
  refreshSchema,
  registerAdminSchema,
  registerSchema,
  resetPasswordSchema,
  verifyOtpStubSchema,
} from "../modules/auth/auth.validation.js";
import { verifyAccessToken, type AccessTokenPayload } from "../modules/auth/tokens.js";
import * as buyerService from "../modules/buyer/buyer.service.js";
import { createBuyerSchema, updateBuyerSchema } from "../modules/buyer/buyer.validation.js";
import * as corporateService from "../modules/corporate/corporate.service.js";
import {
  createOrganizationSchema,
  updateOrganizationSchema,
} from "../modules/corporate/corporate.validation.js";
import * as deviceService from "../modules/device/device.service.js";
import {
  addDeviceImageSchema,
  addEvidenceSchema,
  batchCreateDevicesSchema,
  createDeviceSchema,
  reviewDeviceSchema,
  updateDeviceSchema,
} from "../modules/device/device.validation.js";
import * as pricingService from "../modules/pricing/pricing.service.js";
import * as sellerService from "../modules/seller/seller.service.js";
import {
  createSellerSchema,
  rejectKycSchema,
  updateSellerSchema,
} from "../modules/seller/seller.validation.js";
import * as walletService from "../modules/wallet/wallet.service.js";

type AppEnv = {
  Variables: {
    user: AccessTokenPayload;
  };
};

async function readJson(c: { req: { json: () => Promise<unknown> } }): Promise<Record<string, unknown>> {
  try {
    const parsed = await c.req.json();
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function createHonoApp() {
  const app = new Hono<AppEnv>();

  app.use(
    "*",
    cors({
      origin: (origin) => {
        if (!origin) return "";
        const corsOrigins = resolveCorsOrigins(process.env.CORS_ORIGIN);
        return corsOrigins.includes(origin) || corsOrigins.includes("*") ? origin : "";
      },
      allowHeaders: ["Content-Type", "Authorization"],
      allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      maxAge: 86400,
    }),
  );

  app.onError((err, c) => {
    const { status, body } = toErrorPayload(err);
    return c.json(body, status);
  });

  const requireAuthMw: MiddlewareHandler<AppEnv> = async (c, next) => {
    const header = c.req.header("Authorization");
    if (!header?.startsWith("Bearer ")) {
      throw AuthErrors.missingToken();
    }
    try {
      c.set("user", verifyAccessToken(header.slice("Bearer ".length)));
    } catch {
      throw AuthErrors.invalidToken();
    }
    await next();
  };

  function requireRoleMw(...allowed: UserRole[]): MiddlewareHandler<AppEnv> {
    return async (c, next) => {
      const user = c.get("user");
      if (!user) throw AuthErrors.missingToken();
      if (!allowed.includes(user.role)) throw AuthErrors.forbidden();
      await next();
    };
  }

  app.get("/health", (c) =>
    c.json({
      status: "ok",
      service: "cyvra-bidx-api",
      timestamp: new Date().toISOString(),
      databaseBound: Boolean(process.env.DATABASE_URL),
    }),
  );

  app.get("/health/db", async (c) => {
    if (!tryGetPrisma()) {
      return c.json(
        {
          status: "error",
          database: "unreachable",
          message: "DATABASE_URL is not bound on this Worker.",
        },
        503,
      );
    }
    try {
      await prisma.$queryRaw`SELECT 1`;
      return c.json({ status: "ok", database: "connected" });
    } catch (error) {
      return c.json(
        {
          status: "error",
          database: "unreachable",
          message: error instanceof Error ? error.message : "Unknown error",
        },
        503,
      );
    }
  });

  app.get("/", (c) =>
    c.json({
      message: "CYVRA BidX API",
      version: "0.4.0",
      host: "cloudflare-worker",
      modules: [
        "auth",
        "seller",
        "buyer",
        "corporate",
        "devices",
        "auctions",
        "pricing",
        "wallets",
        "admin",
      ],
    }),
  );

  const auth = new Hono<AppEnv>();
  auth.post("/register", async (c) => {
    const data = await authService.register(registerSchema.parse(await readJson(c)));
    return c.json({ success: true, data }, 201);
  });
  auth.post("/admin/register", async (c) => {
    const data = await authService.registerAdmin(registerAdminSchema.parse(await readJson(c)));
    return c.json({ success: true, data }, 201);
  });
  auth.post("/login", async (c) => {
    const body = await readJson(c);
    const staffPortal = Boolean(c.req.query("staff")) || Boolean(body.staffPortal);
    const data = await authService.login(loginSchema.parse(body), { staffPortal });
    return c.json({ success: true, data });
  });
  auth.post("/admin/login", async (c) => {
    const data = await authService.login(loginSchema.parse(await readJson(c)), { staffPortal: true });
    return c.json({ success: true, data });
  });
  auth.post("/refresh", async (c) => {
    const input = refreshSchema.parse(await readJson(c));
    return c.json({ success: true, data: await authService.refresh(input.refreshToken) });
  });
  auth.post("/logout", async (c) => {
    const input = refreshSchema.parse(await readJson(c));
    await authService.logout(input.refreshToken);
    return c.body(null, 204);
  });
  auth.get("/me", requireAuthMw, async (c) => {
    return c.json({ success: true, data: await authService.getProfile(c.get("user").sub) });
  });
  auth.post("/otp/verify", requireAuthMw, async (c) => {
    const input = verifyOtpStubSchema.parse(await readJson(c));
    return c.json({ success: true, data: await authService.verifyOtpStub(c.get("user").sub, input.code) });
  });
  auth.post("/otp/resend", requireAuthMw, async (c) => {
    return c.json({ success: true, data: await authService.resendOtpEmail(c.get("user").sub) });
  });
  auth.post("/password/forgot", async (c) => {
    const input = forgotPasswordSchema.parse(await readJson(c));
    return c.json({ success: true, data: await authService.requestPasswordReset(input.email) });
  });
  auth.post("/password/reset", async (c) => {
    const input = resetPasswordSchema.parse(await readJson(c));
    await authService.resetPassword(input);
    return c.json({ success: true, data: { reset: true } });
  });
  app.route("/api/v1/auth", auth);

  const seller = new Hono<AppEnv>();
  seller.post("/", requireAuthMw, requireRoleMw("INDIVIDUAL", "SELLER", "CORPORATE"), async (c) => {
    const u = c.get("user");
    const data = await sellerService.createSeller(u.sub, u.role, createSellerSchema.parse(await readJson(c)));
    return c.json({ success: true, data }, 201);
  });
  seller.get("/me", requireAuthMw, async (c) => {
    return c.json({ success: true, data: await sellerService.getOwnProfile(c.get("user").sub) });
  });
  seller.patch("/me", requireAuthMw, async (c) => {
    const data = await sellerService.updateOwnProfile(
      c.get("user").sub,
      updateSellerSchema.parse(await readJson(c)),
    );
    return c.json({ success: true, data });
  });
  seller.post("/me/kyc/submit", requireAuthMw, async (c) => {
    return c.json({ success: true, data: await sellerService.submitKyc(c.get("user").sub) });
  });
  seller.get("/admin/pending", requireAuthMw, requireRoleMw("ADMIN"), async (c) => {
    return c.json({ success: true, data: await sellerService.listPendingKyc() });
  });
  seller.get("/:sellerId", requireAuthMw, requireRoleMw("ADMIN"), async (c) => {
    return c.json({ success: true, data: await sellerService.getSellerById(c.req.param("sellerId")) });
  });
  seller.post("/:sellerId/kyc/approve", requireAuthMw, requireRoleMw("ADMIN"), async (c) => {
    return c.json({ success: true, data: await sellerService.approveKyc(c.req.param("sellerId")) });
  });
  seller.post("/:sellerId/kyc/reject", requireAuthMw, requireRoleMw("ADMIN"), async (c) => {
    const input = rejectKycSchema.parse(await readJson(c));
    return c.json({ success: true, data: await sellerService.rejectKyc(c.req.param("sellerId"), input.notes) });
  });
  app.route("/api/v1/seller", seller);

  const buyer = new Hono<AppEnv>();
  buyer.post("/", requireAuthMw, requireRoleMw("BUYER", "INDIVIDUAL"), async (c) => {
    const u = c.get("user");
    const data = await buyerService.createBuyer(u.sub, u.role, createBuyerSchema.parse(await readJson(c)));
    return c.json({ success: true, data }, 201);
  });
  buyer.get("/me", requireAuthMw, async (c) => {
    return c.json({ success: true, data: await buyerService.getOwnProfile(c.get("user").sub) });
  });
  buyer.patch("/me", requireAuthMw, async (c) => {
    const data = await buyerService.updateOwnProfile(
      c.get("user").sub,
      updateBuyerSchema.parse(await readJson(c)),
    );
    return c.json({ success: true, data });
  });
  buyer.get("/:buyerId", requireAuthMw, requireRoleMw("ADMIN"), async (c) => {
    return c.json({ success: true, data: await buyerService.getBuyerById(c.req.param("buyerId")) });
  });
  app.route("/api/v1/buyer", buyer);

  const corporate = new Hono<AppEnv>();
  corporate.post("/", requireAuthMw, requireRoleMw("CORPORATE"), async (c) => {
    const u = c.get("user");
    const data = await corporateService.createOrganization(
      u.sub,
      u.role,
      createOrganizationSchema.parse(await readJson(c)),
    );
    return c.json({ success: true, data }, 201);
  });
  corporate.get("/me", requireAuthMw, async (c) => {
    return c.json({ success: true, data: await corporateService.getOwnProfile(c.get("user").sub) });
  });
  corporate.patch("/me", requireAuthMw, async (c) => {
    const data = await corporateService.updateOwnProfile(
      c.get("user").sub,
      updateOrganizationSchema.parse(await readJson(c)),
    );
    return c.json({ success: true, data });
  });
  corporate.post("/me/compliance/submit", requireAuthMw, async (c) => {
    return c.json({ success: true, data: await corporateService.submitCompliance(c.get("user").sub) });
  });
  corporate.get("/admin/pending", requireAuthMw, requireRoleMw("ADMIN"), async (c) => {
    return c.json({ success: true, data: await corporateService.listPendingCompliance() });
  });
  corporate.get("/:organizationId", requireAuthMw, requireRoleMw("ADMIN"), async (c) => {
    return c.json({
      success: true,
      data: await corporateService.getOrganizationById(c.req.param("organizationId")),
    });
  });
  corporate.post("/:organizationId/compliance/approve", requireAuthMw, requireRoleMw("ADMIN"), async (c) => {
    return c.json({
      success: true,
      data: await corporateService.approveCompliance(c.req.param("organizationId")),
    });
  });
  corporate.post("/:organizationId/compliance/reject", requireAuthMw, requireRoleMw("ADMIN"), async (c) => {
    return c.json({
      success: true,
      data: await corporateService.rejectCompliance(c.req.param("organizationId")),
    });
  });
  app.route("/api/v1/corporate", corporate);

  const devices = new Hono<AppEnv>();
  devices.post("/", requireAuthMw, requireRoleMw("INDIVIDUAL", "SELLER", "CORPORATE"), async (c) => {
    const u = c.get("user");
    const data = await deviceService.createDevice(u.sub, u.role, createDeviceSchema.parse(await readJson(c)));
    return c.json({ success: true, data }, 201);
  });
  devices.post("/batch", requireAuthMw, requireRoleMw("INDIVIDUAL", "SELLER", "CORPORATE"), async (c) => {
    const u = c.get("user");
    const input = batchCreateDevicesSchema.parse(await readJson(c));
    return c.json(
      { success: true, data: await deviceService.createBatchDevices(u.sub, u.role, input.devices) },
      201,
    );
  });
  devices.post("/batch/addons", requireAuthMw, requireRoleMw("INDIVIDUAL", "SELLER", "CORPORATE"), async (c) => {
    const u = c.get("user");
    const input = addonService.batchAddonSchema.parse(await readJson(c));
    return c.json({ success: true, data: await addonService.selectBatchAddons(u.sub, input) }, 201);
  });
  devices.post("/:deviceId/addons", requireAuthMw, requireRoleMw("INDIVIDUAL", "SELLER", "CORPORATE"), async (c) => {
    const u = c.get("user");
    const input = addonService.selectAddonSchema.parse(await readJson(c));
    return c.json(
      { success: true, data: await addonService.selectDeviceAddon(c.req.param("deviceId"), u.sub, input) },
      201,
    );
  });
  devices.get("/", requireAuthMw, async (c) => {
    return c.json({ success: true, data: await deviceService.listOwnDevices(c.get("user").sub) });
  });
  devices.get("/buyer-feed", requireAuthMw, async (c) => {
    const q = c.req.query("q");
    const category = c.req.query("category");
    const eraseOnly = c.req.query("eraseOnly") === "true";
    return c.json({
      success: true,
      data: await adminIntelligence.listBuyerDeviceFeed({ q, category, eraseOnly }),
    });
  });
  devices.get("/admin/verification-queue", requireAuthMw, requireRoleMw("ADMIN"), async (c) => {
    return c.json({ success: true, data: await deviceService.listVerificationQueue() });
  });
  devices.get("/:deviceId", requireAuthMw, async (c) => {
    const u = c.get("user");
    return c.json({
      success: true,
      data: await deviceService.getDevice(c.req.param("deviceId"), u.sub, u.role),
    });
  });
  devices.patch("/:deviceId", requireAuthMw, async (c) => {
    const data = await deviceService.updateDevice(
      c.req.param("deviceId"),
      c.get("user").sub,
      updateDeviceSchema.parse(await readJson(c)),
    );
    return c.json({ success: true, data });
  });
  devices.post("/:deviceId/activate", requireAuthMw, async (c) => {
    return c.json({
      success: true,
      data: await deviceService.activateDevice(c.req.param("deviceId"), c.get("user").sub),
    });
  });
  devices.post("/:deviceId/submit-verification", requireAuthMw, async (c) => {
    return c.json({
      success: true,
      data: await deviceService.submitForVerification(c.req.param("deviceId"), c.get("user").sub),
    });
  });
  devices.post("/:deviceId/review", requireAuthMw, requireRoleMw("ADMIN"), async (c) => {
    const data = await deviceService.reviewDevice(
      c.req.param("deviceId"),
      c.get("user").sub,
      reviewDeviceSchema.parse(await readJson(c)),
    );
    return c.json({ success: true, data });
  });
  devices.post("/:deviceId/images", requireAuthMw, async (c) => {
    const data = await deviceService.addImage(
      c.req.param("deviceId"),
      c.get("user").sub,
      addDeviceImageSchema.parse(await readJson(c)),
    );
    return c.json({ success: true, data }, 201);
  });
  devices.get("/:deviceId/images", requireAuthMw, async (c) => {
    const u = c.get("user");
    return c.json({
      success: true,
      data: await deviceService.listImages(c.req.param("deviceId"), u.sub, u.role),
    });
  });
  devices.delete("/:deviceId/images/:imageId", requireAuthMw, async (c) => {
    await deviceService.removeImage(c.req.param("deviceId"), c.req.param("imageId"), c.get("user").sub);
    return c.body(null, 204);
  });
  devices.post("/:deviceId/evidence", requireAuthMw, async (c) => {
    const u = c.get("user");
    const data = await deviceService.addEvidence(
      c.req.param("deviceId"),
      u.sub,
      addEvidenceSchema.parse(await readJson(c)),
      u.role,
    );
    return c.json({ success: true, data }, 201);
  });
  devices.get("/:deviceId/evidence", requireAuthMw, async (c) => {
    const u = c.get("user");
    return c.json({
      success: true,
      data: await deviceService.listEvidence(c.req.param("deviceId"), u.sub, u.role),
    });
  });
  devices.get("/:deviceId/evidence/:evidenceId/content", requireAuthMw, async (c) => {
    const u = c.get("user");
    const row = await deviceService.getEvidenceContent(
      c.req.param("deviceId"),
      c.req.param("evidenceId"),
      u.sub,
      u.role,
    );
    if (row.url && !row.dataBase64 && !row.r2Key) {
      return c.json({ success: true, data: { url: row.url, contentType: row.contentType } });
    }
    const bytes = await loadEvidenceBytes(row);
    if (!bytes) {
      return c.json(
        { success: false, error: { code: "EVIDENCE_EMPTY", message: "No file content stored." } },
        404,
      );
    }
    return new Response(Buffer.from(bytes), {
      headers: {
        "Content-Type": row.contentType,
        "Content-Disposition": `inline; filename="${row.fileName}"`,
      },
    });
  });
  app.route("/api/v1/devices", devices);

  const auctions = new Hono<AppEnv>();
  auctions.get("/catalog", async (c) => {
    if (!tryGetPrisma()) {
      return c.json({ success: true, data: [] });
    }
    return c.json({ success: true, data: await auctionService.listPublicCatalog() });
  });
  auctions.get("/catalog/:auctionId", async (c) => {
    return c.json({ success: true, data: await auctionService.getPublicLot(c.req.param("auctionId")) });
  });
  auctions.post("/", requireAuthMw, requireRoleMw("INDIVIDUAL", "SELLER", "CORPORATE"), async (c) => {
    const u = c.get("user");
    const data = await auctionService.createAuction(
      u.sub,
      u.role,
      createAuctionSchema.parse(await readJson(c)),
    );
    return c.json({ success: true, data }, 201);
  });
  auctions.get("/", requireAuthMw, async (c) => {
    return c.json({ success: true, data: await auctionService.listPublishedAuctions() });
  });
  auctions.get("/:auctionId", requireAuthMw, async (c) => {
    return c.json({
      success: true,
      data: await auctionService.getAuction(c.req.param("auctionId"), c.get("user").sub),
    });
  });
  auctions.post("/:auctionId/publish", requireAuthMw, async (c) => {
    return c.json({
      success: true,
      data: await auctionService.publishAuction(c.req.param("auctionId"), c.get("user").sub),
    });
  });
  auctions.post("/:auctionId/bids", requireAuthMw, async (c) => {
    const u = c.get("user");
    const input = placeBidSchema.parse(await readJson(c));
    const data = await auctionService.placeBid(c.req.param("auctionId"), u.sub, u.role, input.amount);
    return c.json({ success: true, data }, 201);
  });
  auctions.get("/:auctionId/bids", requireAuthMw, async (c) => {
    return c.json({ success: true, data: await auctionService.listBids(c.req.param("auctionId")) });
  });
  auctions.post("/:auctionId/close", requireAuthMw, async (c) => {
    const u = c.get("user");
    return c.json({
      success: true,
      data: await auctionService.closeAuction(c.req.param("auctionId"), u.sub, u.role),
    });
  });
  auctions.post("/:auctionId/settle", requireAuthMw, requireRoleMw("ADMIN", "ACCOUNTS"), async (c) => {
    return c.json({
      success: true,
      data: await auctionService.settleAuction(c.req.param("auctionId"), c.get("user").sub),
    });
  });
  app.route("/api/v1/auctions", auctions);

  const pricing = new Hono<AppEnv>();
  pricing.get("/grades", async (c) => {
    return c.json({ success: true, data: await pricingService.listGradeRanges() });
  });
  pricing.put("/grades", requireAuthMw, requireRoleMw("ADMIN"), async (c) => {
    const input = pricingService.upsertGradeSchema.parse(await readJson(c));
    return c.json({ success: true, data: await pricingService.upsertGradeRange(input) });
  });
  pricing.get("/addons", async (c) => {
    return c.json({ success: true, data: await addonService.listAddonPricing() });
  });
  pricing.put("/addons", requireAuthMw, requireRoleMw("ADMIN"), async (c) => {
    const input = addonService.upsertAddonPricingSchema.parse(await readJson(c));
    return c.json({ success: true, data: await addonService.upsertAddonPricing(input) });
  });
  app.route("/api/v1/pricing", pricing);

  const erase = new Hono<AppEnv>();
  erase.post("/webhook", async (c) => {
    const rawBody = await c.req.text();
    const ok = await addonService.verifyWebhookSignature(
      rawBody,
      c.req.header("X-Cyvra-Signature"),
      process.env.ERASE_WEBHOOK_SECRET,
    );
    if (!ok) {
      return c.json(
        { success: false, error: { code: "INVALID_SIGNATURE", message: "Invalid webhook signature." } },
        401,
      );
    }
    const parsed = JSON.parse(rawBody || "{}");
    const data = await addonService.ingestEraseCertificate(addonService.eraseWebhookSchema.parse(parsed));
    return c.json({ success: true, data }, 201);
  });
  app.route("/api/v1/erase", erase);

  const wallets = new Hono<AppEnv>();
  wallets.get("/me", requireAuthMw, async (c) => {
    const wallet = await walletService.ensureWallet(c.get("user").sub);
    return c.json({ success: true, data: await walletService.serializeWallet(wallet.id) });
  });
  wallets.get("/", requireAuthMw, requireRoleMw("ADMIN", "ACCOUNTS"), async (c) => {
    return c.json({ success: true, data: await walletService.listWallets() });
  });
  wallets.post("/adjust", requireAuthMw, requireRoleMw("ADMIN", "ACCOUNTS"), async (c) => {
    const input = walletService.adjustWalletSchema.parse(await readJson(c));
    return c.json({ success: true, data: await walletService.adjustWallet(input, c.get("user").sub) });
  });
  wallets.get("/:walletId", requireAuthMw, requireRoleMw("ADMIN", "ACCOUNTS"), async (c) => {
    return c.json({
      success: true,
      data: await walletService.serializeWallet(c.req.param("walletId")),
    });
  });
  wallets.post("/:walletId/freeze", requireAuthMw, requireRoleMw("ADMIN", "ACCOUNTS"), async (c) => {
    return c.json({
      success: true,
      data: await walletService.setWalletStatus(c.req.param("walletId"), "FROZEN"),
    });
  });
  wallets.post("/:walletId/unfreeze", requireAuthMw, requireRoleMw("ADMIN", "ACCOUNTS"), async (c) => {
    return c.json({
      success: true,
      data: await walletService.setWalletStatus(c.req.param("walletId"), "ACTIVE"),
    });
  });
  app.route("/api/v1/wallets", wallets);

  const admin = new Hono<AppEnv>();
  admin.get("/dashboard", requireAuthMw, requireRoleMw("ADMIN", "ACCOUNTS"), async (c) => {
    return c.json({ success: true, data: await adminService.getDashboard(c.get("user").sub) });
  });
  admin.get("/analytics", requireAuthMw, requireRoleMw("ADMIN", "ACCOUNTS"), async (c) => {
    return c.json({
      success: true,
      data: await adminIntelligence.getAnalytics(c.get("user").sub, c.req.query("range")),
    });
  });
  admin.get("/sellers", requireAuthMw, requireRoleMw("ADMIN", "ACCOUNTS"), async (c) => {
    return c.json({
      success: true,
      data: await adminIntelligence.listSellersDirectory({
        q: c.req.query("q"),
        type: c.req.query("type"),
        kyc: c.req.query("kyc"),
        status: c.req.query("status"),
        otp: c.req.query("otp"),
      }),
    });
  });
  admin.get("/sellers/:userId", requireAuthMw, requireRoleMw("ADMIN", "ACCOUNTS"), async (c) => {
    return c.json({
      success: true,
      data: await adminIntelligence.getSellerDetail360(c.req.param("userId")),
    });
  });
  admin.get("/buyers", requireAuthMw, requireRoleMw("ADMIN", "ACCOUNTS"), async (c) => {
    return c.json({
      success: true,
      data: await adminIntelligence.listBuyersDirectory({
        q: c.req.query("q"),
        wallet: c.req.query("wallet"),
        activity: c.req.query("activity"),
        status: c.req.query("status"),
        otp: c.req.query("otp"),
      }),
    });
  });
  admin.get("/buyers/:userId", requireAuthMw, requireRoleMw("ADMIN", "ACCOUNTS"), async (c) => {
    return c.json({
      success: true,
      data: await adminIntelligence.getBuyerDetail360(c.req.param("userId")),
    });
  });
  admin.patch("/users/:userId/status", requireAuthMw, requireRoleMw("ADMIN"), async (c) => {
    return c.json({
      success: true,
      data: await adminIntelligence.updateUserAccountStatus(
        c.req.param("userId"),
        await readJson(c),
        c.get("user").sub,
      ),
    });
  });
  admin.get("/auctions/intelligence", requireAuthMw, requireRoleMw("ADMIN", "ACCOUNTS"), async (c) => {
    return c.json({
      success: true,
      data: await adminIntelligence.listAuctionIntelligence({
        q: c.req.query("q"),
        outcome: c.req.query("outcome"),
        category: c.req.query("category"),
        grade: c.req.query("grade"),
        eraseOnly: c.req.query("eraseOnly") === "true",
      }),
    });
  });
  admin.get("/auctions/:auctionId/bids", requireAuthMw, requireRoleMw("ADMIN", "ACCOUNTS"), async (c) => {
    return c.json({
      success: true,
      data: await adminIntelligence.getAuctionBidLadder(c.req.param("auctionId")),
    });
  });
  admin.get("/inventory", requireAuthMw, requireRoleMw("ADMIN", "ACCOUNTS"), async (c) => {
    return c.json({
      success: true,
      data: await adminIntelligence.listStaffInventory({
        q: c.req.query("q"),
        category: c.req.query("category"),
        status: c.req.query("status"),
      }),
    });
  });
  admin.get("/allowlist", requireAuthMw, requireRoleMw("ADMIN"), async (c) => {
    await adminService.requireSuper(c.get("user").sub);
    return c.json({ success: true, data: await adminService.listAllowlist() });
  });
  admin.post("/allowlist", requireAuthMw, requireRoleMw("ADMIN"), async (c) => {
    await adminService.requireSuper(c.get("user").sub);
    return c.json(
      { success: true, data: await adminService.upsertAllowlist(await readJson(c), c.get("user").sub) },
      201,
    );
  });
  admin.delete("/allowlist/:id", requireAuthMw, requireRoleMw("ADMIN"), async (c) => {
    await adminService.requireSuper(c.get("user").sub);
    await adminService.deleteAllowlist(c.req.param("id"));
    return c.body(null, 204);
  });
  admin.get("/reports", requireAuthMw, requireRoleMw("ADMIN", "ACCOUNTS"), (c) => {
    return c.json({ success: true, data: adminService.REPORT_CATALOG });
  });
  admin.get("/reports/:reportKey", requireAuthMw, requireRoleMw("ADMIN", "ACCOUNTS"), async (c) => {
    return c.json({
      success: true,
      data: await adminService.getReport(c.req.param("reportKey")),
    });
  });
  app.route("/api/v1/admin", admin);

  return app;
}
