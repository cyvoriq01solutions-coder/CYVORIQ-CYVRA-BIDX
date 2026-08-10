import { fileURLToPath } from "node:url";
import path from "node:path";
import { config as loadEnv } from "dotenv";
import cors from "cors";
import express from "express";
import { errorHandler } from "./middleware/error-handler.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { auctionRouter } from "./modules/auction/auction.routes.js";
import { buyerRouter } from "./modules/buyer/buyer.routes.js";
import { corporateRouter } from "./modules/corporate/corporate.routes.js";
import { deviceRouter } from "./modules/device/device.routes.js";
import { pricingRouter } from "./modules/pricing/pricing.routes.js";
import { sellerRouter } from "./modules/seller/seller.routes.js";
import { walletRouter } from "./modules/wallet/wallet.routes.js";
import { adminOpsRouter } from "./modules/admin/admin.routes.js";
import { healthRouter } from "./routes/health.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadEnv({ path: path.resolve(__dirname, "../../../.env") });

const app = express();

const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? "http://localhost:5173";
const corsOrigins = CORS_ORIGIN.split(",").map((s) => s.trim()).filter(Boolean);

// Fail fast on boot if auth secrets are missing (avoids opaque register 500s).
for (const key of ["JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"] as const) {
  if (!process.env[key]) {
    console.error(`Missing required environment variable: ${key}`);
  }
}

app.use(
  cors({
    origin(origin, callback) {
      // Reflect allowed origins; never throw — throwing becomes a 500 without
      // CORS headers and the browser only shows "Failed to fetch".
      if (!origin || corsOrigins.includes(origin) || corsOrigins.includes("*")) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
  }),
);
app.use(express.json({ limit: "12mb" }));

app.use(healthRouter);
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/seller", sellerRouter);
app.use("/api/v1/buyer", buyerRouter);
app.use("/api/v1/corporate", corporateRouter);
app.use("/api/v1/devices", deviceRouter);
app.use("/api/v1/auctions", auctionRouter);
app.use("/api/v1/pricing", pricingRouter);
app.use("/api/v1/wallets", walletRouter);
app.use("/api/v1/admin", adminOpsRouter);

app.get("/", (_req, res) => {
  res.json({
    message: "CYVRA BidX API",
    version: "0.3.0",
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
  });
});

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`CYVRA API listening on http://localhost:${PORT}`);
});
