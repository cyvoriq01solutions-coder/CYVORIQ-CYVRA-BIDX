import { DomainError } from "../../shared/domain-error.js";

export const AuthErrors = {
  emailTaken: () => new DomainError("AUTH_EMAIL_TAKEN", "An account with this email already exists.", 409),
  invalidCredentials: () =>
    new DomainError("AUTH_INVALID_CREDENTIALS", "Email or password is incorrect.", 401),
  invalidOtp: () =>
    new DomainError("AUTH_INVALID_OTP", "OTP code is incorrect.", 401),
  otpEmailFailed: () =>
    new DomainError(
      "AUTH_OTP_EMAIL_FAILED",
      "We could not send the verification email. Check your address or try again shortly.",
      502,
    ),
  otpSendFailed: (detail?: string) =>
    new DomainError(
      "AUTH_OTP_SEND_FAILED",
      detail
        ? `Could not send the verification email. ${detail}`
        : "Could not send the verification email. Try again in a moment.",
      502,
    ),
  accountNotActive: (status: string) =>
    new DomainError("AUTH_ACCOUNT_NOT_ACTIVE", `Account status is ${status}, not ACTIVE.`, 403),
  invalidRefreshToken: () =>
    new DomainError("AUTH_INVALID_REFRESH_TOKEN", "Refresh token is invalid, expired, or revoked.", 401),
  missingToken: () => new DomainError("AUTH_MISSING_TOKEN", "Authorization token is required.", 401),
  invalidToken: () => new DomainError("AUTH_INVALID_TOKEN", "Authorization token is invalid or expired.", 401),
  forbidden: () => new DomainError("AUTH_FORBIDDEN", "You do not have permission to perform this action.", 403),
  adminDomainRequired: () =>
    new DomainError(
      "AUTH_ADMIN_DOMAIN",
      "Admin accounts must use an @cyvoriq.in or @cyvoriq.com email.",
      403,
    ),
  adminNotAuthorized: () =>
    new DomainError(
      "AUTH_ADMIN_NOT_AUTHORIZED",
      "This email is not authorized by the Super Admin. Ask ceo@cyvoriq.com to add you.",
      403,
    ),
  useAdminPortal: () =>
    new DomainError(
      "AUTH_USE_ADMIN_PORTAL",
      "Staff accounts must sign in through the Admin portal.",
      403,
    ),
  usePublicPortal: () =>
    new DomainError(
      "AUTH_USE_PUBLIC_PORTAL",
      "Public users should register or sign in from the main CYVRA BidX portal.",
      403,
    ),
};
