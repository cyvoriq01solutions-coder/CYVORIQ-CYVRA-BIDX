import { fileURLToPath } from "node:url";
import path from "node:path";
import { config as loadEnv } from "dotenv";
import { defineConfig, env } from "prisma/config";

// This file lives at apps/api/prisma.config.ts. Two directories up is the
// monorepo root, where the single .env file lives (see .env.example).
// Resolved from this file's own location rather than process.cwd(), since
// npm workspace scripts run with cwd set to apps/api, not the repo root -
// a plain `dotenv/config` here would silently look in the wrong place.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadEnv({ path: path.resolve(__dirname, "../../.env") });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Prisma 7 uses THIS url specifically for CLI operations (generate,
    // migrate) - not the app's runtime connection. With a pooled provider
    // (Neon, Supabase), this needs to be the DIRECT/unpooled connection
    // string, not the pooled one apps/api/src/db.ts uses at runtime.
    // See DIRECT_URL vs DATABASE_URL in .env.example.
    url: env("DIRECT_URL"),
  },
});
