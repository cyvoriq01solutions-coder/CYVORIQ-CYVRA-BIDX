import { createPortalAuth } from "@cyvra/staff-web";

/** Origin-isolated Accounts portal session store and auth context hooks. */
export const { AuthProvider, useAuth } = createPortalAuth({
  storageKey: "cyvra.accounts.auth.v1",
  portalPathFor: () => "/desk",
});
