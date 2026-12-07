import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient as CloudflarePrismaClient } from "../generated/prisma-cf/client.js";
import type { PrismaClient } from "../generated/prisma/client.js";
import { runWithPrisma } from "../db.js";
import * as auctionService from "../modules/auction/auction.service.js";
import * as authService from "../modules/auth/auth.service.js";
import { applyWorkerEnv, type WorkerEnv } from "./env.js";
import { createHonoApp } from "./hono-app.js";
import { runWithEvidenceBucket } from "./storage.js";

const app = createHonoApp();

async function withWorkerContext<T>(env: WorkerEnv, fn: () => Promise<T>): Promise<T> {
  applyWorkerEnv(env);
  const databaseUrl = (env.DATABASE_URL || process.env.DATABASE_URL || "").trim();
  if (!databaseUrl) {
    return await runWithEvidenceBucket(env.EVIDENCE_BUCKET, fn);
  }

  const client = new CloudflarePrismaClient({
    adapter: new PrismaNeon({ connectionString: databaseUrl }),
  });
  try {
    return await runWithPrisma(client as unknown as PrismaClient, async () =>
      runWithEvidenceBucket(env.EVIDENCE_BUCKET, fn),
    );
  } finally {
    await client.$disconnect().catch(() => undefined);
  }
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    return withWorkerContext(env, async () => await app.fetch(request));
  },

  async scheduled(_controller: unknown, env: WorkerEnv): Promise<void> {
    await withWorkerContext(env, async () => {
      const databaseUrl = (env.DATABASE_URL || process.env.DATABASE_URL || "").trim();
      if (!databaseUrl) return;
      await auctionService.closeExpiredAuctions();
      await authService.pruneExpiredRefreshTokens?.();
    });
  },
};
