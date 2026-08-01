import { DomainError } from "../../shared/domain-error.js";

export const SellerErrors = {
  profileAlreadyExists: () =>
    new DomainError("SELLER_PROFILE_EXISTS", "This user already has a seller profile.", 409),
  profileNotFound: () => new DomainError("SELLER_NOT_FOUND", "Seller profile not found.", 404),
  wrongRoleForSeller: () =>
    new DomainError(
      "SELLER_ROLE_REQUIRED",
      "Only users registered as SELLER or CORPORATE can create a seller profile.",
      403
    ),
  kycAlreadyPending: () =>
    new DomainError("SELLER_KYC_ALREADY_PENDING", "KYC submission is already under review.", 409),
  kycAlreadyApproved: () =>
    new DomainError("SELLER_KYC_ALREADY_APPROVED", "This seller is already KYC-approved.", 409),
  kycNotPending: () =>
    new DomainError("SELLER_KYC_NOT_PENDING", "There is no pending KYC submission to act on.", 409),
};
