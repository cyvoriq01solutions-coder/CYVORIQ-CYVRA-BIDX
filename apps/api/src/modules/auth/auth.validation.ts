import { z } from "zod";

// Self-registration: Individual (Home/SOHO) or Corporate. Admin/Accounts are provisioned separately.
export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(["INDIVIDUAL", "BUYER", "SELLER", "CORPORATE"]),
  phone: z.string().min(6).optional(),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, "Password must be provided"),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const refreshSchema = z.object({
  refreshToken: z.string().min(1, "Refresh token is required"),
});
export type RefreshInput = z.infer<typeof refreshSchema>;

export const verifyOtpStubSchema = z.object({
  code: z.string().min(4).max(8),
});
export type VerifyOtpStubInput = z.infer<typeof verifyOtpStubSchema>;
