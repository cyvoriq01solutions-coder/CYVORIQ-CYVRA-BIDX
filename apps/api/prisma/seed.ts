/**
 * Seed default Category × Grade tentative price ranges (INR).
 * Run: npm run db:seed --workspace=apps/api
 */
import { fileURLToPath } from "node:url";
import path from "node:path";
import { config as loadEnv } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, "../../../.env");
loadEnv({ path: envPath });

const connectionString = process.env.DATABASE_URL?.trim();
if (!connectionString) {
  console.error(
    `DATABASE_URL is missing.\n` +
      `Expected it in the environment or in: ${envPath}\n` +
      `Fix: rewrite repo-root .env, then run:\n` +
      `  set -a && source .env && set +a && npm run db:seed --workspace=apps/api`,
  );
  process.exit(1);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const categories = [
  "LAPTOP",
  "DESKTOP",
  "MOBILE",
  "TABLET",
  "SERVER",
  "NETWORKING",
  "PERIPHERAL",
] as const;

const grades = [
  { grade: "A_PLUS" as const, min: 25000, max: 45000 },
  { grade: "A" as const, min: 15000, max: 30000 },
  { grade: "B" as const, min: 8000, max: 18000 },
  { grade: "C" as const, min: 3000, max: 9000 },
  { grade: "SCRAP" as const, min: 500, max: 2500 },
];

const multipliers: Record<(typeof categories)[number], number> = {
  LAPTOP: 1,
  DESKTOP: 0.85,
  MOBILE: 0.7,
  TABLET: 0.55,
  SERVER: 1.8,
  NETWORKING: 0.9,
  PERIPHERAL: 0.25,
};

async function main() {
  console.log(`Seeding via host: ${new URL(connectionString!).hostname}`);
  let count = 0;
  for (const category of categories) {
    const m = multipliers[category];
    for (const g of grades) {
      await prisma.gradePriceRange.upsert({
        where: { category_grade: { category, grade: g.grade } },
        create: {
          category,
          grade: g.grade,
          minPrice: Math.round(g.min * m),
          maxPrice: Math.round(g.max * m),
        },
        update: {
          minPrice: Math.round(g.min * m),
          maxPrice: Math.round(g.max * m),
        },
      });
      count += 1;
    }
  }
  console.log(`Seeded ${count} grade price ranges.`);

  for (const row of [
    { email: "ceo@cyvoriq.com", adminKind: "SUPER" as const, notes: "Bootstrap super admin" },
    { email: "techadmin@cyvoriq.com", adminKind: "TECH" as const, notes: "Tech approvals desk" },
    { email: "admin@cyvoriq.in", adminKind: "SUPER" as const, notes: "Primary admin desk" },
    { email: "accounts@cyvoriq.in", adminKind: "ACCOUNTS" as const, notes: "CYVORIQ Accounts desk" },
  ]) {
    await prisma.adminAllowlist.upsert({
      where: { email: row.email },
      create: row,
      update: { adminKind: row.adminKind, notes: row.notes },
    });
  }
  console.log(
    "Ensured admin allowlist for ceo@cyvoriq.com, techadmin@cyvoriq.com, admin@cyvoriq.in, accounts@cyvoriq.in",
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
