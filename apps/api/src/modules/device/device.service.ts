import type { DeviceStatus, UserRole } from "../../generated/prisma/client.js";
import { prisma } from "../../db.js";
import { DeviceErrors } from "./device.errors.js";
import type {
  AddDeviceImageInput,
  CreateDeviceInput,
  UpdateDeviceInput,
} from "./device.validation.js";

const DEVICE_ELIGIBLE_ROLES: UserRole[] = ["SELLER", "CORPORATE"];

async function requireOwnedDevice(deviceId: string, ownerId: string) {
  const device = await prisma.device.findUnique({ where: { id: deviceId } });
  if (!device) {
    throw DeviceErrors.notFound();
  }
  if (device.ownerId !== ownerId) {
    throw DeviceErrors.notOwner();
  }
  return device;
}

export async function createDevice(
  ownerId: string,
  ownerRole: UserRole,
  input: CreateDeviceInput
) {
  if (!DEVICE_ELIGIBLE_ROLES.includes(ownerRole)) {
    throw DeviceErrors.wrongRoleForDevice();
  }
  return prisma.device.create({ data: { ownerId, ...input } });
}

export async function listOwnDevices(ownerId: string) {
  return prisma.device.findMany({
    where: { ownerId },
    orderBy: { createdAt: "desc" },
    include: { images: true },
  });
}

export async function getDevice(deviceId: string, requestingUserId: string, requestingRole: UserRole) {
  const device = await prisma.device.findUnique({ where: { id: deviceId }, include: { images: true } });
  if (!device) {
    throw DeviceErrors.notFound();
  }
  if (device.ownerId !== requestingUserId && requestingRole !== "ADMIN") {
    throw DeviceErrors.notOwner();
  }
  return device;
}

export async function updateDevice(deviceId: string, ownerId: string, input: UpdateDeviceInput) {
  const device = await requireOwnedDevice(deviceId, ownerId);
  if (device.status !== "DRAFT") {
    throw DeviceErrors.notEditable(device.status);
  }
  return prisma.device.update({ where: { id: deviceId }, data: input });
}

export async function activateDevice(deviceId: string, ownerId: string) {
  const device = await requireOwnedDevice(deviceId, ownerId);
  if (device.status !== "DRAFT") {
    throw DeviceErrors.notDraft();
  }
  return prisma.device.update({ where: { id: deviceId }, data: { status: "ACTIVE" as DeviceStatus } });
}

export async function addImage(deviceId: string, ownerId: string, input: AddDeviceImageInput) {
  await requireOwnedDevice(deviceId, ownerId);
  return prisma.deviceImage.create({ data: { deviceId, ...input } });
}

export async function listImages(deviceId: string, requestingUserId: string, requestingRole: UserRole) {
  await getDevice(deviceId, requestingUserId, requestingRole); // reuses the same ownership/admin check
  return prisma.deviceImage.findMany({ where: { deviceId }, orderBy: { createdAt: "asc" } });
}

export async function removeImage(deviceId: string, imageId: string, ownerId: string) {
  await requireOwnedDevice(deviceId, ownerId);
  const image = await prisma.deviceImage.findUnique({ where: { id: imageId } });
  if (!image || image.deviceId !== deviceId) {
    throw DeviceErrors.imageNotFound();
  }
  await prisma.deviceImage.delete({ where: { id: imageId } });
}
