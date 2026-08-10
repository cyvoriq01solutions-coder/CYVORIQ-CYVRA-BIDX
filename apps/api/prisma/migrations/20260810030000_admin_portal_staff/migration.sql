-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "AdminKind" AS ENUM ('SUPER', 'TECH', 'ACCOUNTS');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- AlterTable
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "adminKind" "AdminKind";

-- CreateTable
CREATE TABLE IF NOT EXISTS "admin_allowlist" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "adminKind" "AdminKind" NOT NULL,
    "notes" TEXT,
    "createdById" TEXT,
    "claimedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "admin_allowlist_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "admin_allowlist_email_key" ON "admin_allowlist"("email");

DO $$ BEGIN
  ALTER TABLE "admin_allowlist" ADD CONSTRAINT "admin_allowlist_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

INSERT INTO "admin_allowlist" ("id", "email", "adminKind", "notes", "createdAt", "updatedAt")
VALUES
  ('bootstrap-ceo-super-001', 'ceo@cyvoriq.com', 'SUPER', 'Bootstrap super admin', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('bootstrap-tech-admin-001', 'techadmin@cyvoriq.com', 'TECH', 'Tech approvals desk', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("email") DO NOTHING;
