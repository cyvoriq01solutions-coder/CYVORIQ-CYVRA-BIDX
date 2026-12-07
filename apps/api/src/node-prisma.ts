import { fileURLToPath } from "node:url";
import path from "node:path";
import { config as loadEnv } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.js";
import { setNodePrisma } from "./db.js";

/** Initializes the shared PrismaPg client for local Node dev/CLI processes. */
export function initNodePrisma(): PrismaClient {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  loadEnv({ path: path.resolve(__dirname, "../../../.env") });

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is missing. Set it in the environment or repo-root .env.",
    );
  }

  const adapter = new PrismaPg({ connectionString });
  const client = new PrismaClient({ adapter });
  setNodePrisma(client);
  return client;
}
