-- CreateEnum
CREATE TYPE "EraseAddonProduct" AS ENUM ('CYVRA_ERASE_LAPTOPS', 'CYVRA_ERASE_MOBILE');

-- CreateEnum
CREATE TYPE "EraseAddonMode" AS ENUM ('SELF_RUN', 'MANAGED_HUB', 'DECLINED');

-- CreateEnum
CREATE TYPE "EraseAddonStatus" AS ENUM ('OFFERED', 'TOKEN_ISSUED', 'HUB_SCHEDULED', 'CERTIFICATE_RECEIVED', 'WAIVED', 'DECLINED', 'SETTLED');

-- CreateEnum
CREATE TYPE "EvidenceReportKind" AS ENUM ('GENERAL_AUDIT', 'REPORT_A', 'REPORT_D', 'REPORT_S', 'REPORT_1', 'FINAL_REPORT');

-- CreateEnum
CREATE TYPE "SettlementStatus" AS ENUM ('PENDING', 'SETTLED', 'FAILED', 'WAIVED');

-- AlterTable
ALTER TABLE "devices"
ADD COLUMN "diagnosticVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "eraseCertified" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "device_images"
ADD COLUMN "r2Key" TEXT;

-- AlterTable
ALTER TABLE "device_evidence"
ADD COLUMN "reportKind" "EvidenceReportKind" NOT NULL DEFAULT 'GENERAL_AUDIT',
ADD COLUMN "r2Key" TEXT,
ADD COLUMN "certificateRef" TEXT,
ADD COLUMN "sha256" TEXT;

-- AlterTable
ALTER TABLE "wallets"
ADD COLUMN "heldBalance" DECIMAL(14,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "auctions"
ADD COLUMN "settlementStatus" "SettlementStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN "settledAt" TIMESTAMP(3),
ADD COLUMN "platformFeeInr" DECIMAL(12,2),
ADD COLUMN "addonFeeInr" DECIMAL(12,2),
ADD COLUMN "sellerPayoutInr" DECIMAL(12,2);

-- CreateTable
CREATE TABLE "addon_pricing_configs" (
    "id" TEXT NOT NULL,
    "product" "EraseAddonProduct" NOT NULL,
    "mode" "EraseAddonMode" NOT NULL,
    "feeInr" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "portalUrl" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "addon_pricing_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "device_addon_orders" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "product" "EraseAddonProduct" NOT NULL,
    "mode" "EraseAddonMode" NOT NULL,
    "status" "EraseAddonStatus" NOT NULL DEFAULT 'OFFERED',
    "billingType" TEXT NOT NULL DEFAULT 'DEDUCT_AT_SETTLEMENT',
    "feeInr" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "activationToken" TEXT,
    "certificateRef" TEXT,
    "reportKind" "EvidenceReportKind",
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "device_addon_orders_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "addon_pricing_configs_product_mode_key" ON "addon_pricing_configs"("product", "mode");

-- CreateIndex
CREATE UNIQUE INDEX "device_addon_orders_activationToken_key" ON "device_addon_orders"("activationToken");

-- CreateIndex
CREATE INDEX "device_addon_orders_deviceId_idx" ON "device_addon_orders"("deviceId");

-- CreateIndex
CREATE INDEX "device_addon_orders_sellerId_idx" ON "device_addon_orders"("sellerId");

-- AddForeignKey
ALTER TABLE "device_addon_orders" ADD CONSTRAINT "device_addon_orders_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "devices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "device_addon_orders" ADD CONSTRAINT "device_addon_orders_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Seed default CYVRA ERASE pricing rows idempotently
INSERT INTO "addon_pricing_configs" ("id", "product", "mode", "feeInr", "currency", "title", "description", "portalUrl", "active", "updatedAt")
VALUES
  (gen_random_uuid()::text, 'CYVRA_ERASE_LAPTOPS', 'SELF_RUN', 299.00, 'INR', 'CYVRA ERASE - Laptops (Licensed App)', 'Single-device licensed entitlement on cyvra.co.in with automated Report D diagnostic + Report S NIST sanitization sync.', 'https://cyvra.co.in/download', true, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'CYVRA_ERASE_LAPTOPS', 'MANAGED_HUB', 599.00, 'INR', 'CYVRA ERASE - Laptops (Managed Hub Wipe)', 'CYVORIQ hub engineers perform full NIST/DoD disk wipe, hardware diagnostics, Report D and Report S certification at intake.', 'https://cyvra.co.in/', true, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'CYVRA_ERASE_MOBILE', 'SELF_RUN', 199.00, 'INR', 'CYVRA ERASE - Mobile (Licensed App)', 'Single-device mobile entitlement on cyvoriq.co.in capturing 7 evidence domains (Report 1) and verified Final Report sanitization.', 'https://cyvoriq.co.in/create-account', true, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'CYVRA_ERASE_MOBILE', 'MANAGED_HUB', 399.00, 'INR', 'CYVRA ERASE - Mobile (Managed Hub Wipe)', 'CYVORIQ lab team validates IMEI/FRP health and runs verified crypto-erasure (Report 1 + Final Report) before listing.', 'https://cyvoriq.co.in/', true, CURRENT_TIMESTAMP)
ON CONFLICT ("product", "mode") DO NOTHING;
