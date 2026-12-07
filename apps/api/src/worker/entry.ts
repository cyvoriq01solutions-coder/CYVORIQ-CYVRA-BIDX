import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient as CloudflarePrismaClient } from "../generated/prisma-cf/client.js";
import type { PrismaClient } from "../generated/prisma/client.js";
import { runWithPrisma } from "../db.js";
import { applyWorkerEnv, type WorkerEnv } from "./env.js";
import { createHonoApp } from "./hono-app.js";

const app = createHonoApp();

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    applyWorkerEnv(env);
    const databaseUrl = (env.DATABASE_URL || process.env.DATABASE_URL || "").trim();
    if (!databaseUrl) {
      return app.fetch(request);
    }

    const client = new CloudflarePrismaClient({
      adapter: new PrismaNeon({ connectionString: databaseUrl }),
    });
    try {
      return await runWithPrisma(client as unknown as PrismaClient, async () => await app.fetch(request));
    } finally {
      await client.$disconnect().catch(() => undefined);
    }
  },
};
