import { Link } from "react-router-dom";
import { PORTAL_URLS } from "@cyvra/staff-web";
import { useAuth } from "../auth.js";

/** Dedicated CYVRA Admin landing page separated from the public auction storefront. */
export function LandingPage() {
  const { user, logout } = useAuth();
  const isStaff = user?.role === "ADMIN";

  return (
    <div className="staff-shell">
      <div className="staff-shell__frame">
        <header className="staff-top">
          <div className="staff-top__inner">
            <Link to="/" className="staff-brand">
              <img src="/logo.png" alt="CYVORIQ" />
              <span>
                CYVRA Admin
                <em>CYVORIQ SOLUTIONS PVT LTD</em>
              </span>
            </Link>
            <nav className="staff-nav">
              <a href={PORTAL_URLS.web}>CYVRA BidX</a>
              <a href={PORTAL_URLS.accounts}>CYVRA Accounts</a>
              {isStaff ? (
                <Link to="/desk" className="is-active">
                  Open desk
                </Link>
              ) : (
                <Link to="/login" className="is-active">
                  Staff sign in
                </Link>
              )}
            </nav>
          </div>
        </header>

        <main className="staff-main">
          <section className="staff-hero">
            <p className="staff-kicker">Internal Operations & Verification Desk</p>
            <h1>CYVRA BidX Operations Portal</h1>
            <p className="staff-lead">
              Dedicated workspace for Super Admin and Tech Admin personnel (@cyvoriq.in /
              @cyvoriq.com). Review seller KYC, corporate compliance, XCQC device verification
              evidence, and marketplace auctions without sharing browser sessions with public users.
            </p>
            <div className="staff-page__actions">
              {isStaff ? (
                <>
                  <Link className="staff-btn" to="/desk">
                    Go to Admin Desk ({user?.adminKind ?? "ADMIN"})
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
                    Sign in to Admin Desk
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
