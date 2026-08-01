import { z } from "zod";

export const createSellerSchema = z.object({
  displayName: z.string().min(2).max(100),
  businessName: z.string().min(2).max(150).optional(),
  addressLine: z.string().min(3).optional(),
  city: z.string().min(2).optional(),
  state: z.string().min(2).optional(),
  postalCode: z.string().min(3).optional(),
  country: z.string().min(2).optional(),
});
export type CreateSellerInput = z.infer<typeof createSellerSchema>;

// Same shape, everything optional - a partial update to an existing profile.
export const updateSellerSchema = createSellerSchema.partial();
export type UpdateSellerInput = z.infer<typeof updateSellerSchema>;
