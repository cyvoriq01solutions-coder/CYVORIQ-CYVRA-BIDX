import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "@cyvra/staff-web";
import { useAuth } from "../auth.js";

interface DashboardData {
  metrics: {
    walletsActive: number;
    walletsFrozen: number;
    auctionsLive: number;
    settlementsPending?: number;
    addonsPending?: number;
    usersTotal: number;
  };
}

/** Finance overview showing active/frozen wallet counters and settlement reporting links. */
export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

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
          <p className="staff-kicker">Accounts desk</p>
          <h1>CYVORIQ Finance & Escrow Control</h1>
          <p className="staff-lead">
            Signed in as {user?.email}. Manage pre-escrow user wallets, inspect transaction trails,
            and generate financial exports.
          </p>
        </div>
      </header>
      {error && <p className="staff-alert">{error}</p>}

      {m && (
        <div className="staff-metric-grid">
          <article>
            <h2>Active wallets</h2>
            <p className="staff-metric">{m.walletsActive}</p>
            <Link to="/desk/wallets">Manage wallets →</Link>
          </article>
          <article>
            <h2>Frozen wallets</h2>
            <p className="staff-metric">{m.walletsFrozen}</p>
            <Link to="/desk/wallets">Review frozen accounts →</Link>
          </article>
          <article>
            <h2>Pending settlements</h2>
            <p className="staff-metric">{m.settlementsPending ?? 0}</p>
            <Link to="/desk/settlements">Execute settlements →</Link>
          </article>
          <article>
            <h2>Live auctions</h2>
            <p className="staff-metric">{m.auctionsLive}</p>
            <Link to="/desk/settlements">Inspect auction clearing →</Link>
          </article>
          <article>
            <h2>Seller devices &amp; customers</h2>
            <p className="staff-metric">{m.usersTotal}</p>
            <Link to="/desk/inventory">View seller inventory →</Link>
          </article>
          <article>
            <h2>Reports center</h2>
            <p className="staff-metric">11</p>
            <Link to="/desk/reports">Export ledgers →</Link>
          </article>
        </div>
      )}
    </div>
  );
}
