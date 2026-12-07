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

const deviceGradeEnum = z.enum(["A_PLUS", "A", "B", "C", "SCRAP"]);

export const createDeviceSchema = z.object({
  category: deviceCategoryEnum,
  manufacturer: z.string().min(1).max(80),
  model: z.string().min(1).max(80),
  serialNumber: z.string().min(1).max(100).optional(),
  conditionNotes: z.string().max(2000).optional(),
  accessories: z.string().max(1000).optional(),
});
export type CreateDeviceInput = z.infer<typeof createDeviceSchema>;

export const updateDeviceSchema = createDeviceSchema.partial();
export type UpdateDeviceInput = z.infer<typeof updateDeviceSchema>;

export const batchCreateDevicesSchema = z.object({
  devices: z.array(createDeviceSchema).min(1).max(100),
});
export type BatchCreateDevicesInput = z.infer<typeof batchCreateDevicesSchema>;

export const addDeviceImageSchema = z.object({
  url: z.string().url(),
  label: z.string().max(60).optional(),
});
export type AddDeviceImageInput = z.infer<typeof addDeviceImageSchema>;

export const addEvidenceSchema = z
  .object({
    type: z.enum(["AUDIT_PDF", "IMAGE", "VIDEO"]),
    reportKind: z
      .enum(["GENERAL_AUDIT", "REPORT_A", "REPORT_D", "REPORT_S", "REPORT_1", "FINAL_REPORT"])
      .optional(),
    fileName: z.string().min(1).max(200),
    contentType: z.string().min(3).max(120),
    dataBase64: z.string().min(1).optional(),
    url: z.string().url().optional(),
    label: z.string().max(80).optional(),
    certificateRef: z.string().max(120).optional(),
  })
  .refine((v) => Boolean(v.dataBase64 || v.url), {
    message: "Provide dataBase64 or url",
  })
  .refine(
    (v) => {
      if (!v.dataBase64) return true;
      // Rough cap ~8MB base64
      return v.dataBase64.length < 11_000_000;
    },
    { message: "File too large for Phase 1 upload (max ~8MB)" },
  );
export type AddEvidenceInput = z.infer<typeof addEvidenceSchema>;

export const reviewDeviceSchema = z.object({
  decision: z.enum(["AUTHORIZE", "REWORK", "REJECT"]),
  grade: deviceGradeEnum.optional(),
  priceRangeMin: z.coerce.number().positive().optional(),
  priceRangeMax: z.coerce.number().positive().optional(),
  adminNotes: z.string().max(2000).optional(),
  physicalRequired: z.boolean().optional(),
  physicalCompleted: z.boolean().optional(),
  diagnosticVerified: z.boolean().optional(),
  eraseCertified: z.boolean().optional(),
});
export type ReviewDeviceInput = z.infer<typeof reviewDeviceSchema>;
