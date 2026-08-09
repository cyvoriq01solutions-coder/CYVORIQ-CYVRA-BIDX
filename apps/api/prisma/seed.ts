/**
 * Seed default Category × Grade tentative price ranges (INR).
 * Run: npm run db:seed --workspace=apps/api
 *
 * Env must be loaded before importing prisma (ESM evaluates imports first).
 */
import { fileURLToPath } from "node:url";
import path from "node:path";
import { config as loadEnv } from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadEnv({ path: path.resolve(__dirname, "../../../.env") });

const { prisma } = await import("../src/db.js");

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

// Category multipliers (relative to laptop baseline)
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
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
