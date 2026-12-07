import { z } from "zod";
import { prisma } from "../../db.js";
import { DomainError } from "../../shared/domain-error.js";

export const upsertGradeSchema = z.object({
  category: z.enum([
    "LAPTOP",
    "DESKTOP",
    "MOBILE",
    "TABLET",
    "SERVER",
    "NETWORKING",
    "PERIPHERAL",
  ]),
  grade: z.enum(["A_PLUS", "A", "B", "C", "SCRAP"]),
  minPrice: z.coerce.number().nonnegative(),
  maxPrice: z.coerce.number().positive(),
});

export type UpsertGradeInput = z.infer<typeof upsertGradeSchema>;

export async function listGradeRanges() {
  const rows = await prisma.gradePriceRange.findMany({
    orderBy: [{ category: "asc" }, { grade: "asc" }],
  });
  return rows.map((r) => ({
    ...r,
    minPrice: r.minPrice.toString(),
    maxPrice: r.maxPrice.toString(),
  }));
}

export async function upsertGradeRange(input: UpsertGradeInput) {
  if (input.maxPrice < input.minPrice) {
    throw new DomainError("PRICE_RANGE_INVALID", "maxPrice must be >= minPrice.", 400);
  }
  const row = await prisma.gradePriceRange.upsert({
    where: {
      category_grade: { category: input.category, grade: input.grade },
    },
    create: {
      category: input.category,
      grade: input.grade,
      minPrice: input.minPrice,
      maxPrice: input.maxPrice,
    },
    update: {
      minPrice: input.minPrice,
      maxPrice: input.maxPrice,
    },
  });
  return {
    ...row,
    minPrice: row.minPrice.toString(),
    maxPrice: row.maxPrice.toString(),
  };
}
