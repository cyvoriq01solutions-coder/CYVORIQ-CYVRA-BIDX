import { Link } from "react-router-dom";
import { PORTAL_URLS } from "@cyvra/staff-web";
import { useAuth } from "../auth.js";

/** Dedicated CYVRA Accounts landing page for CYVORIQ finance and escrow staff. */
export function LandingPage() {
  const { user, logout } = useAuth();
  const allowed = user?.role === "ACCOUNTS" || (user?.role === "ADMIN" && user?.adminKind === "SUPER");

  return (
    <div className="staff-shell">
      <div className="staff-shell__frame">
        <header className="staff-top">
          <div className="staff-top__inner">
            <Link to="/" className="staff-brand">
              <img src="/logo.png" alt="CYVORIQ" />
              <span>
                CYVRA Accounts
                <em>CYVORIQ SOLUTIONS PVT LTD</em>
              </span>
            </Link>
            <nav className="staff-nav">
              <a href={PORTAL_URLS.web}>CYVRA BidX</a>
              <a href={PORTAL_URLS.admin}>CYVRA Admin</a>
              {allowed ? (
                <Link to="/desk" className="is-active">
                  Open accounts desk
                </Link>
              ) : (
                <Link to="/login" className="is-active">
                  Finance sign in
                </Link>
              )}
            </nav>
          </div>
        </header>

        <main className="staff-main">
          <section className="staff-hero">
            <p className="staff-kicker">Internal Finance & Escrow Operations</p>
            <h1>CYVRA Accounts Control Desk</h1>
            <p className="staff-lead">
              Dedicated portal for Accounts staff and Super Admin (@cyvoriq.in / @cyvoriq.com).
              Manage seller and buyer pre-escrow wallet ledgers, process manual adjustments, freeze
              or reactivate wallets, and export audited settlement reports.
            </p>
            <div className="staff-page__actions">
              {allowed ? (
                <>
                  <Link className="staff-btn" to="/desk">
                    Go to Accounts Desk ({user?.role})
                  </Link>
                  <button
                    type="button"
                    className="staff-btn staff-btn--ghost"
                    onClick={() => void logout()}
                  >
                    Sign out ({user?.email})
                  </button>
                </>
              ) : (
                <>
                  <Link className="staff-btn" to="/login">
                    Sign in to Accounts Desk
                  </Link>
                  <Link className="staff-btn staff-btn--ghost" to="/register">
                    Claim authorized staff seat
                  </Link>
                </>
              )}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
