import { DomainError } from "../../shared/domain-error.js";

export const CorporateErrors = {
  profileAlreadyExists: () =>
    new DomainError("CORPORATE_PROFILE_EXISTS", "This user already has an organization profile.", 409),
  profileNotFound: () => new DomainError("CORPORATE_NOT_FOUND", "Organization profile not found.", 404),
  wrongRoleForCorporate: () =>
    new DomainError(
      "CORPORATE_ROLE_REQUIRED",
      "Only users registered as CORPORATE can create an organization profile.",
      403
    ),
  complianceAlreadyPending: () =>
    new DomainError(
      "CORPORATE_COMPLIANCE_ALREADY_PENDING",
      "Compliance submission is already under review.",
      409
    ),
  complianceAlreadyApproved: () =>
    new DomainError(
      "CORPORATE_COMPLIANCE_ALREADY_APPROVED",
      "This organization is already compliance-approved.",
      409
    ),
  complianceNotPending: () =>
    new DomainError(
      "CORPORATE_COMPLIANCE_NOT_PENDING",
      "There is no pending compliance submission to act on.",
      409
    ),
};
