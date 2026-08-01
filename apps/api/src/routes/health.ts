import { Router } from "express";
import { prisma } from "../db.js";

export const healthRouter = Router();

// Liveness: is the API process running at all.
healthRouter.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "cyvra-api", timestamp: new Date().toISOString() });
});

// Readiness: is the API process AND its database connection healthy.
// Use this one for deploy health checks, not the liveness probe above.
healthRouter.get("/health/db", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", database: "connected" });
  } catch (error) {
    res.status(503).json({
      status: "error",
      database: "unreachable",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
});
