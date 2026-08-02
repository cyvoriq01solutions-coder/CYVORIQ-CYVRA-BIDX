import { DomainError } from "../../shared/domain-error.js";

export const BuyerErrors = {
  profileAlreadyExists: () =>
    new DomainError("BUYER_PROFILE_EXISTS", "This user already has a buyer profile.", 409),
  profileNotFound: () => new DomainError("BUYER_NOT_FOUND", "Buyer profile not found.", 404),
  wrongRoleForBuyer: () =>
    new DomainError(
      "BUYER_ROLE_REQUIRED",
      "Only users registered as BUYER can create a buyer profile.",
      403
    ),
};
