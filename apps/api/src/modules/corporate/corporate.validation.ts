import { z } from "zod";

export const createOrganizationSchema = z.object({
  legalName: z.string().min(2).max(150),
  gstNumber: z.string().min(4).max(20).optional(),
  panNumber: z.string().min(4).max(20).optional(),
  addressLine: z.string().min(3).optional(),
  city: z.string().min(2).optional(),
  state: z.string().min(2).optional(),
  postalCode: z.string().min(3).optional(),
  country: z.string().min(2).optional(),
});
export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;

export const updateOrganizationSchema = createOrganizationSchema.partial();
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
