import type { DeviceGrade, DeviceStatus, UserRole } from "../../generated/prisma/client.js";
import { prisma } from "../../db.js";
import { DomainError } from "../../shared/domain-error.js";
import type {
  AddDeviceImageInput,
  AddEvidenceInput,
  CreateDeviceInput,
  ReviewDeviceInput,
  UpdateDeviceInput,
} from "./device.validation.js";

const DEVICE_ELIGIBLE_ROLES: UserRole[] = ["INDIVIDUAL", "SELLER", "CORPORATE"];

export const DeviceErrors = {
  notFound: () => new DomainError("DEVICE_NOT_FOUND", "Device not found.", 404),
  notOwner: () => new DomainError("DEVICE_NOT_OWNER", "You do not own this device.", 403),
  wrongRoleForDevice: () =>
    new DomainError(
      "DEVICE_ROLE_REQUIRED",
      "Only Individual or Corporate users can register devices.",
      403,
    ),
  notEditable: (status: string) =>
    new DomainError("DEVICE_NOT_EDITABLE", `Device in status ${status} cannot be edited.`, 409),
  notDraft: () => new DomainError("DEVICE_NOT_DRAFT", "Device must be in DRAFT status.", 409),
  imageNotFound: () => new DomainError("DEVICE_IMAGE_NOT_FOUND", "Image not found.", 404),
  kycRequired: () =>
    new DomainError(
      "DEVICE_KYC_REQUIRED",
      "Complete and get KYC approved before submitting a device for verification.",
      403,
    ),
  evidenceRequired: () =>
    new DomainError(
      "DEVICE_EVIDENCE_REQUIRED",
      "Upload an audit PDF and at least one image before submitting for verification.",
      409,
    ),
  invalidTransition: (from: string, to: string) =>
    new DomainError(
      "DEVICE_INVALID_TRANSITION",
      `Cannot move device from ${from} to ${to}.`,
      409,
    ),
};

function mapEvidence(e: {
  id: string;
  deviceId: string;
  type: string;
  fileName: string;
  contentType: string;
  url: string | null;
  label: string | null;
  dataBase64: string | null;
  createdAt: Date;
}) {
  return {
    id: e.id,
    deviceId: e.deviceId,
    type: e.type,
    fileName: e.fileName,
    contentType: e.contentType,
    url: e.url,
    label: e.label,
    hasData: Boolean(e.dataBase64),
    createdAt: e.createdAt.toISOString(),
  };
}

async function requireOwnedDevice(deviceId: string, ownerId: string) {
  const device = await prisma.device.findUnique({ where: { id: deviceId } });
  if (!device) throw DeviceErrors.notFound();
  if (device.ownerId !== ownerId) throw DeviceErrors.notOwner();
  return device;
}

async function assertKycApproved(ownerId: string) {
  const seller = await prisma.seller.findUnique({ where: { userId: ownerId } });
  if (!seller || seller.kycStatus !== "APPROVED") {
    throw DeviceErrors.kycRequired();
  }
}

export async function createDevice(
  ownerId: string,
  ownerRole: UserRole,
  input: CreateDeviceInput,
) {
  if (!DEVICE_ELIGIBLE_ROLES.includes(ownerRole)) {
    throw DeviceErrors.wrongRoleForDevice();
  }
  return prisma.device.create({
    data: { ownerId, ...input, status: "DRAFT" },
    include: { images: true, evidence: true },
  });
}

export async function listOwnDevices(ownerId: string) {
  const devices = await prisma.device.findMany({
    where: { ownerId },
    orderBy: { createdAt: "desc" },
    include: { images: true, evidence: true },
  });
  return devices.map((d) => ({
    ...d,
    priceRangeMin: d.priceRangeMin?.toString() ?? null,
    priceRangeMax: d.priceRangeMax?.toString() ?? null,
    evidence: d.evidence.map(mapEvidence),
  }));
}

export async function getDevice(
  deviceId: string,
  requestingUserId: string,
  requestingRole: UserRole,
) {
  const device = await prisma.device.findUnique({
    where: { id: deviceId },
    include: { images: true, evidence: true },
  });
  if (!device) throw DeviceErrors.notFound();
  if (
    device.ownerId !== requestingUserId &&
    requestingRole !== "ADMIN" &&
    requestingRole !== "ACCOUNTS"
  ) {
    throw DeviceErrors.notOwner();
  }
  return {
    ...device,
    priceRangeMin: device.priceRangeMin?.toString() ?? null,
    priceRangeMax: device.priceRangeMax?.toString() ?? null,
    evidence: device.evidence.map(mapEvidence),
  };
}

export async function updateDevice(deviceId: string, ownerId: string, input: UpdateDeviceInput) {
  const device = await requireOwnedDevice(deviceId, ownerId);
  if (!["DRAFT", "MEDIA_PENDING", "REWORK"].includes(device.status)) {
    throw DeviceErrors.notEditable(device.status);
  }
  const updated = await prisma.device.update({
    where: { id: deviceId },
    data: input,
    include: { images: true, evidence: true },
  });
  return {
    ...updated,
    priceRangeMin: updated.priceRangeMin?.toString() ?? null,
    priceRangeMax: updated.priceRangeMax?.toString() ?? null,
    evidence: updated.evidence.map(mapEvidence),
  };
}

export async function addImage(deviceId: string, ownerId: string, input: AddDeviceImageInput) {
  const device = await requireOwnedDevice(deviceId, ownerId);
  if (!["DRAFT", "MEDIA_PENDING", "REWORK"].includes(device.status)) {
    throw DeviceErrors.notEditable(device.status);
  }
  const image = await prisma.deviceImage.create({ data: { deviceId, ...input } });
  if (device.status === "DRAFT") {
    await prisma.device.update({
      where: { id: deviceId },
      data: { status: "MEDIA_PENDING" },
    });
  }
  return image;
}

export async function listImages(
  deviceId: string,
  requestingUserId: string,
  requestingRole: UserRole,
) {
  await getDevice(deviceId, requestingUserId, requestingRole);
  return prisma.deviceImage.findMany({ where: { deviceId }, orderBy: { createdAt: "asc" } });
}

export async function removeImage(deviceId: string, imageId: string, ownerId: string) {
  await requireOwnedDevice(deviceId, ownerId);
  const image = await prisma.deviceImage.findUnique({ where: { id: imageId } });
  if (!image || image.deviceId !== deviceId) throw DeviceErrors.imageNotFound();
  await prisma.deviceImage.delete({ where: { id: imageId } });
}

export async function addEvidence(deviceId: string, ownerId: string, input: AddEvidenceInput) {
  const device = await requireOwnedDevice(deviceId, ownerId);
  if (!["DRAFT", "MEDIA_PENDING", "REWORK"].includes(device.status)) {
    throw DeviceErrors.notEditable(device.status);
  }

  if (input.type === "AUDIT_PDF") {
    await prisma.deviceEvidence.deleteMany({
      where: { deviceId, type: "AUDIT_PDF" },
    });
  }

  const evidence = await prisma.deviceEvidence.create({
    data: {
      deviceId,
      type: input.type,
      fileName: input.fileName,
      contentType: input.contentType,
      dataBase64: input.dataBase64,
      url: input.url,
      label: input.label,
    },
  });

  if (device.status === "DRAFT") {
    await prisma.device.update({
      where: { id: deviceId },
      data: { status: "MEDIA_PENDING" },
    });
  }

  return mapEvidence(evidence);
}

export async function listEvidence(
  deviceId: string,
  requestingUserId: string,
  requestingRole: UserRole,
) {
  await getDevice(deviceId, requestingUserId, requestingRole);
  const rows = await prisma.deviceEvidence.findMany({
    where: { deviceId },
    orderBy: { createdAt: "asc" },
  });
  return rows.map(mapEvidence);
}

export async function getEvidenceContent(
  deviceId: string,
  evidenceId: string,
  requestingUserId: string,
  requestingRole: UserRole,
) {
  await getDevice(deviceId, requestingUserId, requestingRole);
  const row = await prisma.deviceEvidence.findUnique({ where: { id: evidenceId } });
  if (!row || row.deviceId !== deviceId) {
    throw DeviceErrors.notFound();
  }
  return row;
}

export async function submitForVerification(deviceId: string, ownerId: string) {
  await assertKycApproved(ownerId);
  const device = await requireOwnedDevice(deviceId, ownerId);
  if (!["DRAFT", "MEDIA_PENDING", "REWORK"].includes(device.status)) {
    throw DeviceErrors.invalidTransition(device.status, "AWAITING_VERIFICATION");
  }

  const [pdfCount, imageCount] = await Promise.all([
    prisma.deviceEvidence.count({ where: { deviceId, type: "AUDIT_PDF" } }),
    prisma.deviceEvidence.count({ where: { deviceId, type: "IMAGE" } }),
  ]);
  const legacyImages = await prisma.deviceImage.count({ where: { deviceId } });
  if (pdfCount < 1 || imageCount + legacyImages < 1) {
    throw DeviceErrors.evidenceRequired();
  }

  const updated = await prisma.device.update({
    where: { id: deviceId },
    data: { status: "AWAITING_VERIFICATION", adminNotes: null },
    include: { images: true, evidence: true },
  });
  return {
    ...updated,
    priceRangeMin: updated.priceRangeMin?.toString() ?? null,
    priceRangeMax: updated.priceRangeMax?.toString() ?? null,
    evidence: updated.evidence.map(mapEvidence),
  };
}

export async function listVerificationQueue() {
  const devices = await prisma.device.findMany({
    where: { status: { in: ["AWAITING_VERIFICATION", "VERIFIED", "REWORK"] } },
    orderBy: { updatedAt: "asc" },
    include: {
      images: true,
      evidence: true,
      owner: { select: { id: true, email: true, role: true } },
    },
  });
  return devices.map((d) => ({
    ...d,
    priceRangeMin: d.priceRangeMin?.toString() ?? null,
    priceRangeMax: d.priceRangeMax?.toString() ?? null,
    evidence: d.evidence.map(mapEvidence),
  }));
}

export async function reviewDevice(
  deviceId: string,
  adminId: string,
  input: ReviewDeviceInput,
) {
  const device = await prisma.device.findUnique({ where: { id: deviceId } });
  if (!device) throw DeviceErrors.notFound();
  if (!["AWAITING_VERIFICATION", "VERIFIED", "REWORK"].includes(device.status)) {
    throw DeviceErrors.invalidTransition(device.status, input.decision);
  }

  let status: DeviceStatus;
  let grade: DeviceGrade | null = device.grade;
  let priceRangeMin = device.priceRangeMin;
  let priceRangeMax = device.priceRangeMax;
  let priceRangeOverridden = device.priceRangeOverridden;

  if (input.decision === "REWORK") {
    status = "REWORK";
  } else if (input.decision === "REJECT") {
    status = "ARCHIVED";
  } else {
    // AUTHORIZE
    if (!input.grade) {
      throw new DomainError("DEVICE_GRADE_REQUIRED", "Grade is required to authorize.", 400);
    }
    grade = input.grade;

    const table = await prisma.gradePriceRange.findUnique({
      where: {
        category_grade: { category: device.category, grade: input.grade },
      },
    });

    if (input.priceRangeMin != null && input.priceRangeMax != null) {
      priceRangeMin = String(input.priceRangeMin) as unknown as typeof priceRangeMin;
      priceRangeMax = String(input.priceRangeMax) as unknown as typeof priceRangeMax;
      priceRangeOverridden = true;
    } else if (table) {
      priceRangeMin = table.minPrice;
      priceRangeMax = table.maxPrice;
      priceRangeOverridden = false;
    } else {
      throw new DomainError(
        "PRICE_RANGE_MISSING",
        "No default price range for this category/grade. Provide an override or seed pricing.",
        400,
      );
    }
    status = "AUTHORIZED";
  }

  const updated = await prisma.device.update({
    where: { id: deviceId },
    data: {
      status,
      grade,
      priceRangeMin,
      priceRangeMax,
      priceRangeOverridden,
      adminNotes: input.adminNotes ?? null,
      physicalRequired: input.physicalRequired ?? device.physicalRequired,
      physicalCompleted: input.physicalCompleted ?? device.physicalCompleted,
      reviewedById: adminId,
      reviewedAt: new Date(),
    },
    include: { images: true, evidence: true },
  });

  return {
    ...updated,
    priceRangeMin: updated.priceRangeMin?.toString() ?? null,
    priceRangeMax: updated.priceRangeMax?.toString() ?? null,
    evidence: updated.evidence.map(mapEvidence),
  };
}

/** Legacy activate kept for older clients — maps to MEDIA_PENDING readiness */
export async function activateDevice(deviceId: string, ownerId: string) {
  const device = await requireOwnedDevice(deviceId, ownerId);
  if (device.status !== "DRAFT" && device.status !== "MEDIA_PENDING") {
    throw DeviceErrors.notDraft();
  }
  const updated = await prisma.device.update({
    where: { id: deviceId },
    data: { status: "MEDIA_PENDING" as DeviceStatus },
    include: { images: true, evidence: true },
  });
  return {
    ...updated,
    priceRangeMin: updated.priceRangeMin?.toString() ?? null,
    priceRangeMax: updated.priceRangeMax?.toString() ?? null,
    evidence: updated.evidence.map(mapEvidence),
  };
}
