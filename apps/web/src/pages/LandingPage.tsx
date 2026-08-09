import { Link } from "react-router-dom";
import "../landing.css";

export function LandingPage() {
  return (
    <div className="landing">
      <header className="landing__stage">
        <nav className="landing__nav">
          <a href="#trust" className="landing__nav-quiet">
            Trust
          </a>
          <a href="#journey" className="landing__nav-quiet">
            Journey
          </a>
          <Link to="/login" className="landing__nav-cta">
            Sign in
          </Link>
        </nav>

        <div className="landing__hero">
          <img src="/logo.png" alt="CYVORIQ Solutions" className="landing__brand-mark" />
          <p className="landing__brand-name">CYVORIQ</p>
          <h1 className="landing__headline">Verified IT assets. Fair Indian auctions.</h1>
          <p className="landing__subhead">
            CYVRA BidX helps Home and SOHO sellers recover value through remote verification,
            grade-based pricing, and competing bids — with audit evidence you can trust.
          </p>
          <div className="landing__cta-row">
            <Link to="/register?type=individual" className="landing__btn landing__btn--primary">
              Sell as Individual
            </Link>
            <Link to="/register?type=enterprise" className="landing__btn landing__btn--secondary">
              Enterprise (Phase 2)
            </Link>
          </div>
        </div>
      </header>

      <section className="landing__band" id="journey">
        <div className="landing__container">
          <h2 className="landing__section-heading">How an Individual sale works</h2>
          <p className="landing__section-lead">
            One path from registration to authorized auction — no instant-quote black box.
          </p>
          <ol className="landing__flow">
            <li>
              <strong>Register &amp; KYC</strong>
              <span>Email/password plus OTP stub, then seller KYC for admin approval.</span>
            </li>
            <li>
              <strong>Device &amp; evidence</strong>
              <span>Add one device, upload audit PDF and photos (Erase/XCQC coming soon).</span>
            </li>
            <li>
              <strong>Remote authorize</strong>
              <span>Admin grades and sets a tentative Category × Grade price range.</span>
            </li>
            <li>
              <strong>Auction</strong>
              <span>List when authorized. Escrow and settlement arrive after Phase 1.</span>
            </li>
          </ol>
        </div>
      </section>

      <section className="landing__trust" id="trust">
        <div className="landing__container">
          <h2 className="landing__section-heading">Built for Indian trust</h2>
          <p className="landing__section-lead">
            Light-touch assurance for Home sellers and procurement buyers who need a clear chain of
            evidence.
          </p>
          <ul className="landing__trust-list">
            <li>Remote review of audit PDF + media before any listing goes live</li>
            <li>Grade-linked tentative price ranges with optional admin override</li>
            <li>Wallet held pre-escrow via CYVORIQ Accounts until settlement lands</li>
            <li>DPDP-aligned handling posture for personal and device data</li>
          </ul>
        </div>
      </section>

      <footer className="landing__footer">
        <div className="landing__container landing__footer-row">
          <span>CYVORIQ Solutions Pvt. Ltd. — CYVRA BidX</span>
          <span>India · {new Date().getFullYear()}</span>
        </div>
      </footer>
    </div>
  );
}
