import { DomainError } from "../../shared/domain-error.js";

export const DeviceErrors = {
  wrongRoleForDevice: () =>
    new DomainError(
      "DEVICE_ROLE_REQUIRED",
      "Only users registered as SELLER or CORPORATE can register a device.",
      403
    ),
  notFound: () => new DomainError("DEVICE_NOT_FOUND", "Device not found.", 404),
  notOwner: () =>
    new DomainError("DEVICE_NOT_OWNER", "You do not own this device.", 403),
  notEditable: (status: string) =>
    new DomainError(
      "DEVICE_NOT_EDITABLE",
      `Device status is ${status}. Only DRAFT devices can be edited.`,
      409
    ),
  notDraft: () =>
    new DomainError("DEVICE_NOT_DRAFT", "Only DRAFT devices can be activated.", 409),
  imageNotFound: () => new DomainError("DEVICE_IMAGE_NOT_FOUND", "Image not found.", 404),
};
