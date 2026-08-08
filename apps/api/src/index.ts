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
import { sellerRouter } from "./modules/seller/seller.routes.js";
import { healthRouter } from "./routes/health.js";

// This file lives at apps/api/src/index.ts. Three directories up is the
// monorepo root, where the single .env file lives. Resolved explicitly
// rather than via bare `dotenv/config`, since that defaults to CWD, which
// is apps/api (not the repo root) when run through an npm workspace script.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadEnv({ path: path.resolve(__dirname, "../../../.env") });

const app = express();

const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? "http://localhost:5173";

app.use(cors({ origin: CORS_ORIGIN }));
app.use(express.json());

app.use(healthRouter);
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/seller", sellerRouter);
app.use("/api/v1/buyer", buyerRouter);
app.use("/api/v1/corporate", corporateRouter);
app.use("/api/v1/devices", deviceRouter);
app.use("/api/v1/auctions", auctionRouter);

app.get("/", (_req, res) => {
  res.json({ message: "CYVRA BidX API", version: "0.1.0" });
});

// Must be registered last - Express routes errors here from any handler
// above that calls next(err), or throws inside an async handler wrapped
// in try/catch that forwards to next().
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`CYVRA API listening on http://localhost:${PORT}`);
});
