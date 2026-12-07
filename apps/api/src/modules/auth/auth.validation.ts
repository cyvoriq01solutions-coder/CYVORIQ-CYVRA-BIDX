import { z } from "zod";

// Self-registration: Individual (Home/SOHO) or Corporate. Admin/Accounts via /admin/register only.
export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(["INDIVIDUAL", "BUYER", "SELLER", "CORPORATE"]),
  phone: z.string().min(6).optional(),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const registerAdminSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
});
export type RegisterAdminInput = z.infer<typeof registerAdminSchema>;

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

export const forgotPasswordSchema = z.object({
  email: z.string().email(),
});
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  email: z.string().email(),
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const adminAllowlistSchema = z.object({
  email: z.string().email(),
  adminKind: z.enum(["SUPER", "TECH", "ACCOUNTS"]),
  notes: z.string().max(500).optional(),
});
export type AdminAllowlistInput = z.infer<typeof adminAllowlistSchema>;
