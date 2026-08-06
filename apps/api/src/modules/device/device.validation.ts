import { z } from "zod";

const deviceCategoryEnum = z.enum([
  "LAPTOP",
  "DESKTOP",
  "MOBILE",
  "TABLET",
  "SERVER",
  "NETWORKING",
  "PERIPHERAL",
]);

export const createDeviceSchema = z.object({
  category: deviceCategoryEnum,
  manufacturer: z.string().min(1).max(80),
  model: z.string().min(1).max(80),
  serialNumber: z.string().min(1).max(100).optional(),
  conditionNotes: z.string().max(2000).optional(),
});
export type CreateDeviceInput = z.infer<typeof createDeviceSchema>;

export const updateDeviceSchema = createDeviceSchema.partial();
export type UpdateDeviceInput = z.infer<typeof updateDeviceSchema>;

export const addDeviceImageSchema = z.object({
  url: z.string().url(),
  label: z.string().max(60).optional(),
});
export type AddDeviceImageInput = z.infer<typeof addDeviceImageSchema>;
