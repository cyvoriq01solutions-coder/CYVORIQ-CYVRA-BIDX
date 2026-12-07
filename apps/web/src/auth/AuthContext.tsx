import type { UserRole } from "@cyvra/shared";
import { createPortalAuth } from "@cyvra/staff-web";

/** Resolves the workspace base path for public seller, buyer, and corporate roles. */
export function portalPathFor(role: UserRole, _adminKind?: string | null): string {
  if (role === "CORPORATE") return "/corporate";
  if (role === "INDIVIDUAL" || role === "BUYER" || role === "SELLER") return "/app";
  return "/";
}

/** Public storefront browser-isolated session store and auth context hooks. */
export const { AuthProvider, useAuth } = createPortalAuth({
  storageKey: "cyvoriq.auth.v1",
  otpStubKey: "cyvoriq.otpStub.v1",
  portalPathFor,
});
