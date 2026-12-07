import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch, PORTAL_URLS } from "@cyvra/staff-web";
import { useAuth } from "../auth.js";

interface DashboardData {
  me: { email: string; role: string; adminKind: string | null };
  metrics: {
    usersTotal: number;
    kycPending: number;
    devicesAwaiting: number;
    devicesRework: number;
    devicesAuthorized: number;
    evidenceUploads: number;
    walletsActive: number;
    walletsFrozen: number;
    auctionsLive: number;
    allowlistPending: number;
    compliancePending?: number;
    addonsPending?: number;
    settlementsPending?: number;
    cyvoriqApprovalsPending: number;
  };
}

/** Executive and technical operations overview showing live database counters. */
export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const kind = user?.adminKind ?? "TECH";

  useEffect(() => {
    void apiFetch<DashboardData>("/api/v1/admin/dashboard")
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load dashboard"));
  }, []);

  const m = data?.metrics;

  return (
    <div className="staff-page">
      <header className="staff-page__header">
        <div>
          <p className="staff-kicker">{kind === "SUPER" ? "Super Admin" : "Tech Admin"}</p>
          <h1>
            {kind === "SUPER"
              ? "Executive operations dashboard"
              : "Approvals & verification desk"}
          </h1>
          <p className="staff-lead">
            Signed in as {user?.email}. Operational oversight for KYC, XCQC device verification,
            corporate compliance, and marketplace auctions.
          </p>
        </div>
      </header>
      {error && <p className="staff-alert">{error}</p>}

      {kind === "TECH" && m && (
        <div className="staff-metric-grid">
          <article>
            <h2>KYC pending</h2>
            <p className="staff-metric">{m.kycPending}</p>
            <Link to="/desk/kyc">Open KYC queue →</Link>
          </article>
          <article>
            <h2>Device verification pending</h2>
            <p className="staff-metric">{m.devicesAwaiting}</p>
            <Link to="/desk/verification">Review devices →</Link>
          </article>
          <article>
            <h2>Rework requested</h2>
            <p className="staff-metric">{m.devicesRework}</p>
          </article>
          <article>
            <h2>Evidence uploads</h2>
            <p className="staff-metric">{m.evidenceUploads}</p>
          </article>
          <article>
            <h2>CYVORIQ approvals outstanding</h2>
            <p className="staff-metric">{m.cyvoriqApprovalsPending}</p>
            <div>
              <Link to="/desk/kyc">KYC</Link> · <Link to="/desk/compliance">Corporate</Link>
            </div>
          </article>
          <article>
            <h2>Pricing &amp; Erase fees</h2>
            <p className="staff-metric">{m.addonsPending ?? 0}</p>
            <Link to="/desk/pricing">Edit rates →</Link>
          </article>
          <article>
            <h2>Registered accounts</h2>
            <p className="staff-metric">{m.usersTotal}</p>
          </article>
        </div>
      )}

      {kind === "SUPER" && m && (
        <div className="staff-metric-grid">
          <article>
            <h2>Platform users</h2>
            <p className="staff-metric">{m.usersTotal}</p>
          </article>
          <article>
            <h2>Approvals outstanding</h2>
            <p className="staff-metric">{m.cyvoriqApprovalsPending}</p>
            <div>
              <Link to="/desk/kyc">KYC</Link> · <Link to="/desk/compliance">Corporate</Link> ·{" "}
              <Link to="/desk/verification">Devices</Link>
            </div>
          </article>
          <article>
            <h2>Active Erase add-ons</h2>
            <p className="staff-metric">{m.addonsPending ?? 0}</p>
            <Link to="/desk/pricing">Pricing &amp; Erase fees →</Link>
          </article>
          <article>
            <h2>Authorized devices</h2>
            <p className="staff-metric">{m.devicesAuthorized}</p>
            <Link to="/desk/marketplace">Live auctions →</Link>
          </article>
          <article>
            <h2>Wallets active</h2>
            <p className="staff-metric">{m.walletsActive}</p>
            <div>
              <Link to="/desk/wallets">Desk view</Link> ·{" "}
              <a href={PORTAL_URLS.accounts}>Accounts portal →</a>
            </div>
          </article>
          <article>
            <h2>Staff seats waiting</h2>
            <p className="staff-metric">{m.allowlistPending}</p>
            <Link to="/desk/staff">Authorize emails →</Link>
          </article>
          <article>
            <h2>Reports center</h2>
            <p>XLS / PDF exports for leadership and ops.</p>
            <Link to="/desk/reports">Open reports →</Link>
          </article>
        </div>
      )}
    </div>
  );
}
