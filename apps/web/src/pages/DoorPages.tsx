import { Link } from "react-router-dom";

function DoorChrome({ children }: { children: React.ReactNode }) {
  return (
    <div className="portal">
      <nav className="landing__nav" style={{ borderBottom: "1px solid var(--cq-line)", background: "#fff" }}>
        <Link to="/" className="landing__nav-brand" style={{ textDecoration: "none" }}>
          <img src="/logo.png" alt="CYVORIQ" className="landing__nav-logo" />
          <span>CYVRA BidX</span>
        </Link>
        <div className="landing__nav-links">
          <Link to="/display-bid">Display Bid</Link>
          <Link to="/sell">Sell</Link>
          <Link to="/bid">Bid</Link>
          <Link to="/login" className="landing__nav-cta">
            Sign in
          </Link>
        </div>
      </nav>
      <main className="portal__main">{children}</main>
    </div>
  );
}

/** Seller entry door separating Individual Seller and Corporate / Enterprise ITAD onboarding. */
export function SellDoorPage() {
  return (
    <DoorChrome>
      <header className="portal-page__header">
        <div>
          <p className="portal-kicker">Seller Entry Door</p>
          <h1>List verified devices on CYVRA BidX</h1>
          <p className="portal-lead">
            Choose your seller track below. Individual sellers onboard with PAN/Aadhaar KYC, while
            organizations submit bulk corporate lots under GSTIN compliance.
          </p>
        </div>
      </header>
      <div className="door-grid">
        <article className="portal-card">
          <p className="portal-kicker">Home & Individual</p>
          <h2>Individual Seller</h2>
          <p className="portal-lead">
            List laptops, mobiles, tablets, or desktops after OTP + KYC verification, diagnostic
            checks, and optional CYVRA Erase wipe proof.
          </p>
          <div className="portal-page__actions" style={{ marginTop: "1rem" }}>
            <Link className="portal__btn portal__btn--primary" to="/sell/individual/register">
              Register as seller
            </Link>
            <Link className="portal__btn portal__btn--ghost" to="/sell/individual/login">
              Seller sign in
            </Link>
          </div>
        </article>

        <article className="portal-card">
          <p className="portal-kicker">Enterprise ITAD</p>
          <h2>Corporate & Fleet Seller</h2>
          <p className="portal-lead">
            Decommission enterprise hardware fleets with GSTIN compliance, lot grading, audit
            evidence, and settlement tracking.
          </p>
          <div className="portal-page__actions" style={{ marginTop: "1rem" }}>
            <Link className="portal__btn portal__btn--primary" to="/sell/corporate/register">
              Register enterprise
            </Link>
            <Link className="portal__btn portal__btn--ghost" to="/sell/corporate/login">
              Corporate sign in
            </Link>
          </div>
        </article>
      </div>
    </DoorChrome>
  );
}

/** Buyer entry door for bidding registration, sign-in, and Display Bid exploration. */
export function BidDoorPage() {
  return (
    <DoorChrome>
      <header className="portal-page__header">
        <div>
          <p className="portal-kicker">Buyer Entry Door</p>
          <h1>Bid on verified electronics & IT fleets</h1>
          <p className="portal-lead">
            Preview live inspected inventory on Display Bid or register for a verified buyer wallet
            to place real-time auction bids.
          </p>
        </div>
      </header>
      <div className="door-grid">
        <article className="portal-card">
          <p className="portal-kicker">Verified Bidders</p>
          <h2>Join active auctions</h2>
          <p className="portal-lead">
            Create an approved buyer account with email OTP verification and wallet-backed bidding
            limits.
          </p>
          <div className="portal-page__actions" style={{ marginTop: "1rem" }}>
            <Link className="portal__btn portal__btn--primary" to="/bid/register">
              Register to bid
            </Link>
            <Link className="portal__btn portal__btn--ghost" to="/bid/login">
              Bidder sign in
            </Link>
          </div>
        </article>

        <article className="portal-card">
          <p className="portal-kicker">Open Preview</p>
          <h2>Browse Display Bid</h2>
          <p className="portal-lead">
            Inspect active verified lots, grade ratings, reserve bands, and closing schedules
            before signing in.
          </p>
          <div className="portal-page__actions" style={{ marginTop: "1rem" }}>
            <Link className="portal__btn portal__btn--primary" to="/display-bid">
              Open Display Bid catalog
            </Link>
          </div>
        </article>
      </div>
    </DoorChrome>
  );
}

/** Platform terms and conditions summary page. */
export function TermsPage() {
  return (
    <DoorChrome>
      <article className="portal-card" style={{ maxWidth: "48rem" }}>
        <p className="portal-kicker">CYVORIQ SOLUTIONS PVT LTD</p>
        <h1>Terms & Conditions</h1>
        <p className="portal-lead">
          Participation on CYVRA BidX requires accurate KYC/GSTIN identity verification, truthful
          hardware disclosure, and binding commitments on winning auction bids.
        </p>
        <p>
          Pre-escrow balances and settlements are administered strictly via authorized CYVORIQ
          Accounts controls. Devices requiring sanitization or diagnostic validation are subject to
          Tech Admin verification prior to publication.
        </p>
        <Link className="portal__btn portal__btn--ghost" to="/">
          ← Back to CYVRA BidX
        </Link>
      </article>
    </DoorChrome>
  );
}

/** Platform privacy and data erasure summary page. */
export function PrivacyPage() {
  return (
    <DoorChrome>
      <article className="portal-card" style={{ maxWidth: "48rem" }}>
        <p className="portal-kicker">CYVORIQ SOLUTIONS PVT LTD</p>
        <h1>Privacy & Data Hygiene Policy</h1>
        <p className="portal-lead">
          CYVORIQ collects identity, organization, and diagnostic verification metadata solely for
          marketplace compliance, escrow auditability, and fraud prevention.
        </p>
        <p>
          Media erasure certificates generated via CYVRA Erase verify data sanitization prior to
          device resale and do not retain personal files stored on auctioned hardware.
        </p>
        <Link className="portal__btn portal__btn--ghost" to="/">
          ← Back to CYVRA BidX
        </Link>
      </article>
    </DoorChrome>
  );
}
