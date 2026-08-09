import { DomainError } from "../../shared/domain-error.js";

export const AuthErrors = {
  emailTaken: () => new DomainError("AUTH_EMAIL_TAKEN", "An account with this email already exists.", 409),
  invalidCredentials: () =>
    new DomainError("AUTH_INVALID_CREDENTIALS", "Email or password is incorrect.", 401),
  invalidOtp: () =>
    new DomainError("AUTH_INVALID_OTP", "OTP code is incorrect.", 401),
  accountNotActive: (status: string) =>
    new DomainError("AUTH_ACCOUNT_NOT_ACTIVE", `Account status is ${status}, not ACTIVE.`, 403),
  invalidRefreshToken: () =>
    new DomainError("AUTH_INVALID_REFRESH_TOKEN", "Refresh token is invalid, expired, or revoked.", 401),
  missingToken: () => new DomainError("AUTH_MISSING_TOKEN", "Authorization token is required.", 401),
  invalidToken: () => new DomainError("AUTH_INVALID_TOKEN", "Authorization token is invalid or expired.", 401),
  forbidden: () => new DomainError("AUTH_FORBIDDEN", "You do not have permission to perform this action.", 403),
};
