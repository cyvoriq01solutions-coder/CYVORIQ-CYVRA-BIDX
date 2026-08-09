import { z } from "zod";

export const createSellerSchema = z.object({
  displayName: z.string().min(2).max(100),
  businessName: z.string().min(2).max(150).optional(),
  panNumber: z.string().min(5).max(20).optional(),
  aadhaarLast4: z.string().length(4).optional(),
  bankAccount: z.string().min(6).max(30).optional(),
  bankIfsc: z.string().min(5).max(20).optional(),
  addressLine: z.string().min(3).optional(),
  city: z.string().min(2).optional(),
  state: z.string().min(2).optional(),
  postalCode: z.string().min(3).optional(),
  country: z.string().min(2).optional(),
});
export type CreateSellerInput = z.infer<typeof createSellerSchema>;

export const updateSellerSchema = createSellerSchema.partial();
export type UpdateSellerInput = z.infer<typeof updateSellerSchema>;

export const rejectKycSchema = z.object({
  notes: z.string().max(1000).optional(),
});
