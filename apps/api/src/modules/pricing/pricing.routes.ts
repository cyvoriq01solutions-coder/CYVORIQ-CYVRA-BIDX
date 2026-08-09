import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../db.js";
import { DomainError } from "../../shared/domain-error.js";
import { requireAuth } from "../auth/middleware/require-auth.js";
import { requireRole } from "../auth/middleware/require-role.js";

export const pricingRouter = Router();

const upsertSchema = z.object({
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

pricingRouter.get("/grades", async (_req, res, next) => {
  try {
    const rows = await prisma.gradePriceRange.findMany({
      orderBy: [{ category: "asc" }, { grade: "asc" }],
    });
    res.status(200).json({
      success: true,
      data: rows.map((r) => ({
        ...r,
        minPrice: r.minPrice.toString(),
        maxPrice: r.maxPrice.toString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

pricingRouter.put("/grades", requireAuth, requireRole("ADMIN"), async (req, res, next) => {
  try {
    const input = upsertSchema.parse(req.body);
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
    res.status(200).json({
      success: true,
      data: {
        ...row,
        minPrice: row.minPrice.toString(),
        maxPrice: row.maxPrice.toString(),
      },
    });
  } catch (err) {
    next(err);
  }
});
