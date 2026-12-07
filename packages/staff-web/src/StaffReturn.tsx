import type { PublicUser } from "@cyvra/shared";

const envObj = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
const host = typeof window !== "undefined" ? window.location.hostname : "";
const isStagingHost = host.endsWith(".workers.dev") || host.endsWith(".pages.dev");

/** Canonical cross-portal URLs resolved from Vite build env or host environment. */
export const PORTAL_URLS = {
  web:
    envObj.VITE_WEB_URL ||
    (isStagingHost
      ? "https://cyvra-bidx-web-staging.cyvoriq01solutions.workers.dev"
      : "https://www.cyvoriq.in"),
  admin:
    envObj.VITE_ADMIN_URL ||
    (isStagingHost ? "https://cyvoriq-admin-staging.pages.dev" : "https://admin.cyvoriq.in"),
  accounts:
    envObj.VITE_ACCOUNTS_URL ||
    (isStagingHost
      ? "https://cyvoriq-accounts-staging.pages.dev"
      : "https://accounts.cyvoriq.in"),
} as const;

/** Fallback card shown when an authenticated user belongs to a different portal. */
export function StaffReturn({
  portalName,
  user,
  onLogout,
}: {
  portalName: string;
  user: PublicUser;
  onLogout: () => Promise<void>;
}) {
  const recommendedHref =
    user.role === "ACCOUNTS"
      ? PORTAL_URLS.accounts
      : user.role === "ADMIN"
        ? PORTAL_URLS.admin
        : PORTAL_URLS.web;

  const recommendedLabel =
    user.role === "ACCOUNTS"
      ? "Open CYVRA Accounts"
      : user.role === "ADMIN"
        ? "Open CYVRA Admin"
        : "Open CYVRA BidX";

  return (
    <div className="staff-auth">
      <div className="staff-auth__card">
        <img src="/logo.png" alt="CYVORIQ" className="staff-auth__logo" />
        <p className="staff-auth__kicker">Portal access mismatch</p>
        <h1>{portalName} is restricted</h1>
        <p className="staff-auth__lead">
          You are signed in as <strong>{user.email}</strong> ({user.role}
          {user.adminKind ? ` · ${user.adminKind}` : ""}), which does not grant access to this desk.
        </p>
        <div className="staff-page__actions">
          <a className="staff-btn" href={recommendedHref}>
            {recommendedLabel}
          </a>
          <a className="staff-btn staff-btn--ghost" href={PORTAL_URLS.web}>
            CYVRA BidX Home
          </a>
          <button
            type="button"
            className="staff-btn staff-btn--ghost"
            onClick={() => void onLogout()}
          >
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
