import { createPortalAuth } from "@cyvra/staff-web";

/** Origin-isolated Admin portal session store and auth context hooks. */
export const { AuthProvider, useAuth } = createPortalAuth({
  storageKey: "cyvra.admin.auth.v1",
  portalPathFor: () => "/desk",
});
