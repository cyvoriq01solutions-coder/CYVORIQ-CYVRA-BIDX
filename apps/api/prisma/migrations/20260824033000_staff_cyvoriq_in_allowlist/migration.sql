-- Add CYVORIQ staff allowlist entries for @cyvoriq.in admin desks.
INSERT INTO "admin_allowlist" ("id", "email", "adminKind", "notes", "createdAt", "updatedAt")
VALUES
  ('bootstrap-admin-cyvoriq-in', 'admin@cyvoriq.in', 'SUPER', 'Primary admin desk', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('bootstrap-accounts-cyvoriq-in', 'accounts@cyvoriq.in', 'ACCOUNTS', 'CYVORIQ Accounts desk', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("email") DO UPDATE SET
  "adminKind" = EXCLUDED."adminKind",
  "notes" = EXCLUDED."notes",
  "updatedAt" = CURRENT_TIMESTAMP;
