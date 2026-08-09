import { fileURLToPath } from "node:url";
import path from "node:path";
import { config as loadEnv } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.js";

// Load repo-root .env before reading DATABASE_URL (seed/CLI scripts import
// this module before their own dotenv calls run under ESM).
const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadEnv({ path: path.resolve(__dirname, "../../../.env") });

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error(
    "DATABASE_URL is missing. Set it in the environment (Render) or repo-root .env (Codespaces).",
  );
}

// Prisma 7 is Rust-free by default: no native query engine binary, no
// binaries.prisma.sh dependency at runtime. It connects through a driver
// adapter over the standard `pg` driver instead.
const adapter = new PrismaPg({ connectionString });

// Single shared Prisma client instance for the whole API process.
// Avoids exhausting the Postgres connection pool via multiple instances,
// which matters once this runs under a dev-server watch/reload loop.
export const prisma = new PrismaClient({ adapter });
