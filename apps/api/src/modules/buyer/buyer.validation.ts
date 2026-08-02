import { z } from "zod";

export const createBuyerSchema = z.object({
  displayName: z.string().min(2).max(100),
  businessName: z.string().min(2).max(150).optional(),
  gstNumber: z.string().min(4).max(20).optional(),
  addressLine: z.string().min(3).optional(),
  city: z.string().min(2).optional(),
  state: z.string().min(2).optional(),
  postalCode: z.string().min(3).optional(),
  country: z.string().min(2).optional(),
});
export type CreateBuyerInput = z.infer<typeof createBuyerSchema>;

export const updateBuyerSchema = createBuyerSchema.partial();
export type UpdateBuyerInput = z.infer<typeof updateBuyerSchema>;
