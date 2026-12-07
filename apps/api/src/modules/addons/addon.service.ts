import { randomBytes, timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";
import { z } from "zod";
import type {
  DeviceCategory,
  EraseAddonMode,
  EraseAddonProduct,
  EvidenceReportKind,
} from "../../generated/prisma/client.js";
import { prisma } from "../../db.js";
import { DomainError } from "../../shared/domain-error.js";
import { storeEvidenceBytes } from "../../worker/storage.js";

const DEFAULT_CONFIGS = [
  {
    product: "CYVRA_ERASE_LAPTOPS" as const,
    mode: "SELF_RUN" as const,
    feeInr: 299,
    title: "CYVRA ERASE - Laptops (Licensed App)",
    description:
      "Single-device licensed entitlement on cyvra.co.in with automated Report D diagnostic + Report S NIST sanitization sync.",
    portalUrl: "https://cyvra.co.in/download",
  },
  {
    product: "CYVRA_ERASE_LAPTOPS" as const,
    mode: "MANAGED_HUB" as const,
    feeInr: 599,
    title: "CYVRA ERASE - Laptops (Managed Hub Wipe)",
    description:
      "CYVORIQ hub engineers perform full NIST/DoD disk wipe, hardware diagnostics, Report D and Report S certification at intake.",
    portalUrl: "https://cyvra.co.in/",
  },
  {
    product: "CYVRA_ERASE_MOBILE" as const,
    mode: "SELF_RUN" as const,
    feeInr: 199,
    title: "CYVRA ERASE - Mobile (Licensed App)",
    description:
      "Single-device mobile entitlement on cyvoriq.co.in capturing 7 evidence domains (Report 1) and verified Final Report sanitization.",
    portalUrl: "https://cyvoriq.co.in/create-account",
  },
  {
    product: "CYVRA_ERASE_MOBILE" as const,
    mode: "MANAGED_HUB" as const,
    feeInr: 399,
    title: "CYVRA ERASE - Mobile (Managed Hub Wipe)",
    description:
      "CYVORIQ lab team validates IMEI/FRP health and runs verified crypto-erasure (Report 1 + Final Report) before listing.",
    portalUrl: "https://cyvoriq.co.in/",
  },
];

export const selectAddonSchema = z.object({
  mode: z.enum(["SELF_RUN", "MANAGED_HUB", "DECLINED"]),
  billingType: z.enum(["DEDUCT_AT_SETTLEMENT", "WALLET"]).default("DEDUCT_AT_SETTLEMENT"),
  notes: z.string().max(500).optional(),
});

export const batchAddonSchema = z.object({
  deviceIds: z.array(z.string().uuid()).min(1).max(100),
  mode: z.enum(["SELF_RUN", "MANAGED_HUB", "DECLINED"]),
  billingType: z.enum(["DEDUCT_AT_SETTLEMENT", "WALLET"]).default("DEDUCT_AT_SETTLEMENT"),
});

export const upsertAddonPricingSchema = z.object({
  product: z.enum(["CYVRA_ERASE_LAPTOPS", "CYVRA_ERASE_MOBILE"]),
  mode: z.enum(["SELF_RUN", "MANAGED_HUB"]),
  feeInr: z.coerce.number().nonnegative(),
  title: z.string().min(3).max(140).optional(),
  description: z.string().min(5).max(500).optional(),
  portalUrl: z.string().url().optional(),
  active: z.boolean().optional(),
});

export const eraseWebhookSchema = z
  .object({
    activationToken: z.string().min(4).optional(),
    deviceId: z.string().uuid().optional(),
    serialNumber: z.string().min(1).optional(),
    ownerEmail: z.string().email().optional(),
    reportKind: z.enum(["REPORT_A", "REPORT_D", "REPORT_S", "REPORT_1", "FINAL_REPORT"]),
    certificateRef: z.string().min(3).max(120),
    sha256: z.string().max(128).optional(),
    fileName: z.string().min(1).max(200).default("cyvra-erase-certificate.pdf"),
    contentType: z.string().min(3).max(120).default("application/pdf"),
    dataBase64: z.string().min(1).optional(),
    url: z.string().url().optional(),
  })
  .refine((v) => Boolean(v.activationToken || v.deviceId || (v.serialNumber && v.ownerEmail)), {
    message: "Provide activationToken, deviceId, or serialNumber + ownerEmail",
  })
  .refine((v) => Boolean(v.dataBase64 || v.url), {
    message: "Provide dataBase64 or url for the signed certificate",
  });

/** Resolves the applicable CYVRA ERASE product for a device category, or null when not applicable. */
export function applicableAddonForCategory(category: DeviceCategory): EraseAddonProduct | null {
  if (category === "LAPTOP" || category === "DESKTOP" || category === "SERVER") {
    return "CYVRA_ERASE_LAPTOPS";
  }
  if (category === "MOBILE" || category === "TABLET") {
    return "CYVRA_ERASE_MOBILE";
  }
  return null;
}

/** Ensures default CYVRA ERASE pricing configs exist and returns all active pricing configurations. */
export async function listAddonPricing() {
  const existing = await prisma.addonPricingConfig.findMany({
    orderBy: [{ product: "asc" }, { mode: "asc" }],
  });
  if (existing.length === 0) {
    for (const cfg of DEFAULT_CONFIGS) {
      await prisma.addonPricingConfig.upsert({
        where: { product_mode: { product: cfg.product, mode: cfg.mode } },
        create: cfg,
        update: {},
      });
    }
    const seeded = await prisma.addonPricingConfig.findMany({
      orderBy: [{ product: "asc" }, { mode: "asc" }],
    });
    return seeded.map((c) => ({ ...c, feeInr: c.feeInr.toString() }));
  }
  return existing.map((c) => ({ ...c, feeInr: c.feeInr.toString() }));
}

/** Updates pricing, copy, URL, or availability for a CYVRA ERASE add-on option. */
export async function upsertAddonPricing(input: z.infer<typeof upsertAddonPricingSchema>) {
  await listAddonPricing();
  const base = DEFAULT_CONFIGS.find((c) => c.product === input.product && c.mode === input.mode)!;
  const row = await prisma.addonPricingConfig.upsert({
    where: { product_mode: { product: input.product, mode: input.mode } },
    create: {
      product: input.product,
      mode: input.mode,
      feeInr: input.feeInr,
      title: input.title ?? base.title,
      description: input.description ?? base.description,
      portalUrl: input.portalUrl ?? base.portalUrl,
      active: input.active ?? true,
    },
    update: {
      feeInr: input.feeInr,
      ...(input.title ? { title: input.title } : {}),
      ...(input.description ? { description: input.description } : {}),
      ...(input.portalUrl ? { portalUrl: input.portalUrl } : {}),
      ...(input.active !== undefined ? { active: input.active } : {}),
    },
  });
  return { ...row, feeInr: row.feeInr.toString() };
}

function serializeOrder(
  order: {
    id: string;
    deviceId: string;
    sellerId: string;
    product: EraseAddonProduct;
    mode: EraseAddonMode;
    status: string;
    billingType: string;
    feeInr: { toString(): string };
    activationToken: string | null;
    certificateRef: string | null;
    reportKind: EvidenceReportKind | null;
    notes: string | null;
    createdAt: Date;
    updatedAt: Date;
  },
  portalUrl?: string,
) {
  return {
    id: order.id,
    deviceId: order.deviceId,
    sellerId: order.sellerId,
    product: order.product,
    mode: order.mode,
    status: order.status,
    billingType: order.billingType,
    feeInr: order.feeInr.toString(),
    activationToken: order.activationToken,
    certificateRef: order.certificateRef,
    reportKind: order.reportKind,
    notes: order.notes,
    portalUrl,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
  };
}

/** Records a vendor's selection from the Amazon-style CYVRA ERASE protection modal. */
export async function selectDeviceAddon(
  deviceId: string,
  sellerId: string,
  input: z.infer<typeof selectAddonSchema>,
) {
  const device = await prisma.device.findUnique({ where: { id: deviceId } });
  if (!device) throw new DomainError("DEVICE_NOT_FOUND", "Device not found.", 404);
  if (device.ownerId !== sellerId) {
    throw new DomainError("DEVICE_FORBIDDEN", "You do not own this device.", 403);
  }

  const product = applicableAddonForCategory(device.category);
  if (!product) {
    throw new DomainError(
      "ADDON_NOT_APPLICABLE",
      `Category ${device.category} does not require CYVRA ERASE Laptop/Mobile licensing.`,
      400,
    );
  }

  if (input.mode === "DECLINED") {
    const order = await prisma.deviceAddonOrder.create({
      data: {
        deviceId,
        sellerId,
        product,
        mode: "DECLINED",
        status: "DECLINED",
        billingType: "DEDUCT_AT_SETTLEMENT",
        feeInr: 0,
        notes: input.notes ?? "Vendor opted to upload existing audit report",
      },
    });
    if (device.status === "DRAFT") {
      await prisma.device.update({ where: { id: deviceId }, data: { status: "MEDIA_PENDING" } });
    }
    return serializeOrder(order);
  }

  const configs = await listAddonPricing();
  const cfg = configs.find((c) => c.product === product && c.mode === input.mode);
  if (!cfg || !cfg.active) {
    throw new DomainError("ADDON_UNAVAILABLE", "Selected CYVRA ERASE service is inactive.", 409);
  }

  const fee = Number(cfg.feeInr);
  const tokenPrefix = product === "CYVRA_ERASE_LAPTOPS" ? "CYV-LAP" : "CYV-MOB";
  const activationToken =
    input.mode === "SELF_RUN"
      ? `${tokenPrefix}-${randomBytes(4).toString("hex").toUpperCase()}`
      : null;

  const order = await prisma.$transaction(async (tx) => {
    if (input.billingType === "WALLET" && fee > 0) {
      let wallet = await tx.wallet.findUnique({ where: { userId: sellerId } });
      if (!wallet) wallet = await tx.wallet.create({ data: { userId: sellerId } });
      if (wallet.status === "FROZEN") {
        throw new DomainError("WALLET_FROZEN", "Your wallet is frozen.", 409);
      }
      const available = Number(wallet.balance) - Number(wallet.heldBalance);
      if (available < fee) {
        throw new DomainError(
          "WALLET_INSUFFICIENT",
          "Insufficient available wallet balance for upfront add-on billing; choose deduct at settlement instead.",
          409,
        );
      }
      const nextBalance = Number(wallet.balance) - fee;
      await tx.wallet.update({ where: { id: wallet.id }, data: { balance: nextBalance } });
      await tx.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: "DEBIT",
          amount: fee,
          balanceAfter: nextBalance,
          reason: `${cfg.title} (${device.manufacturer} ${device.model})`,
          reference: activationToken ?? deviceId,
          createdById: sellerId,
        },
      });
    }

    const created = await tx.deviceAddonOrder.create({
      data: {
        deviceId,
        sellerId,
        product,
        mode: input.mode,
        status: input.mode === "SELF_RUN" ? "TOKEN_ISSUED" : "HUB_SCHEDULED",
        billingType: input.billingType,
        feeInr: fee,
        activationToken,
        notes: input.notes,
      },
    });

    await tx.device.update({
      where: { id: deviceId },
      data: {
        ...(device.status === "DRAFT" ? { status: "MEDIA_PENDING" } : {}),
        ...(input.mode === "MANAGED_HUB" ? { physicalRequired: true } : {}),
      },
    });

    return created;
  });

  return serializeOrder(order, cfg.portalUrl);
}

/** Applies a batch CYVRA ERASE protection selection across multiple fleet assets. */
export async function selectBatchAddons(
  sellerId: string,
  input: z.infer<typeof batchAddonSchema>,
) {
  const results = [];
  for (const deviceId of input.deviceIds) {
    const dev = await prisma.device.findUnique({ where: { id: deviceId } });
    if (!dev || dev.ownerId !== sellerId || !applicableAddonForCategory(dev.category)) {
      continue;
    }
    const order = await selectDeviceAddon(deviceId, sellerId, {
      mode: input.mode,
      billingType: input.billingType,
    });
    results.push(order);
  }
  return results;
}

/** Verifies HMAC-SHA256 signature on incoming CYVRA ERASE webhooks using constant-time equality. */
export async function verifyWebhookSignature(
  rawBody: string,
  signatureHex: string | undefined,
  secret: string | undefined,
): Promise<boolean> {
  if (!secret) return true;
  if (!signatureHex) return false;
  const cleanSig = signatureHex.replace(/^sha256=/i, "").trim().toLowerCase();
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, encoder.encode(rawBody));
  const expected = Buffer.from(mac).toString("hex");
  const a = Buffer.from(cleanSig, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Handles signed certificates pushed by api.cyvra.co.in (Report A/D/S) or api.cyvoriq.co.in (Report 1/Final). */
export async function ingestEraseCertificate(input: z.infer<typeof eraseWebhookSchema>) {
  let order = input.activationToken
    ? await prisma.deviceAddonOrder.findUnique({ where: { activationToken: input.activationToken } })
    : null;

  let deviceId = order?.deviceId ?? input.deviceId;
  if (!deviceId && input.serialNumber && input.ownerEmail) {
    const user = await prisma.user.findUnique({
      where: { email: input.ownerEmail.trim().toLowerCase() },
    });
    if (user) {
      const dev = await prisma.device.findFirst({
        where: { ownerId: user.id, serialNumber: input.serialNumber.trim() },
        orderBy: { createdAt: "desc" },
      });
      deviceId = dev?.id;
    }
  }

  if (!deviceId) {
    throw new DomainError("ERASE_TARGET_NOT_FOUND", "No matching device or activation token.", 404);
  }

  const device = await prisma.device.findUnique({ where: { id: deviceId } });
  if (!device) {
    throw new DomainError("DEVICE_NOT_FOUND", "Target device not found.", 404);
  }

  if (!order) {
    order = await prisma.deviceAddonOrder.findFirst({
      where: { deviceId, status: { in: ["TOKEN_ISSUED", "HUB_SCHEDULED", "OFFERED"] } },
      orderBy: { createdAt: "desc" },
    });
  }

  let storedR2Key: string | null = null;
  let storedBase64: string | null = input.dataBase64 ?? null;
  if (input.dataBase64) {
    const stored = await storeEvidenceBytes({
      key: `devices/${deviceId}/erase-${Date.now()}-${input.fileName.replace(/[^a-zA-Z0-9._-]/g, "_")}`,
      base64: input.dataBase64,
      contentType: input.contentType,
    });
    storedR2Key = stored.r2Key;
    storedBase64 = stored.dataBase64;
  }

  const isDiagnostic = input.reportKind === "REPORT_D" || input.reportKind === "REPORT_1";
  const isSanitized = input.reportKind === "REPORT_S" || input.reportKind === "FINAL_REPORT";

  const evidence = await prisma.$transaction(async (tx) => {
    const ev = await tx.deviceEvidence.create({
      data: {
        deviceId,
        type: "AUDIT_PDF",
        reportKind: input.reportKind,
        fileName: input.fileName,
        contentType: input.contentType,
        dataBase64: storedBase64,
        r2Key: storedR2Key,
        url: input.url ?? null,
        label: `CYVRA ${input.reportKind.replace("_", " ")} (${input.certificateRef})`,
        certificateRef: input.certificateRef,
        sha256: input.sha256 ?? null,
      },
    });

    if (order) {
      await tx.deviceAddonOrder.update({
        where: { id: order.id },
        data: {
          status: "CERTIFICATE_RECEIVED",
          certificateRef: input.certificateRef,
          reportKind: input.reportKind,
        },
      });
    }

    await tx.device.update({
      where: { id: deviceId },
      data: {
        ...(device.status === "DRAFT" ? { status: "MEDIA_PENDING" } : {}),
        ...(isDiagnostic || isSanitized ? { diagnosticVerified: true } : {}),
        ...(isSanitized ? { eraseCertified: true } : {}),
      },
    });

    return ev;
  });

  return {
    deviceId,
    evidenceId: evidence.id,
    reportKind: evidence.reportKind,
    diagnosticVerified: isDiagnostic || isSanitized || device.diagnosticVerified,
    eraseCertified: isSanitized || device.eraseCertified,
  };
}
