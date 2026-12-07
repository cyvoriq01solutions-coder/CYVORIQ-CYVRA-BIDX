import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import "../landing.css";

export function LandingPage() {
  const stageRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    let frame = 0;
    function onMove(e: MouseEvent) {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const rect = el!.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        el!.style.setProperty("--parallax-x", `${x * 12}px`);
        el!.style.setProperty("--parallax-y", `${y * 8}px`);
      });
    }
    el.addEventListener("mousemove", onMove);
    return () => {
      el.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="landing">
      <header className="landing__stage" ref={stageRef}>
        <div className="landing__stage-bg" aria-hidden="true">
          <img
            src="/hero-silhouettes.png"
            alt=""
            className="landing__stage-photo landing__stage-photo--people"
          />
          <img
            src="/hero-devices-soft.png"
            alt=""
            className="landing__stage-photo landing__stage-photo--devices"
          />
          <div className="landing__stage-wash" />
        </div>

        <nav className="landing__nav">
          <div className="landing__nav-brand">
            <img src="/logo.png" alt="" className="landing__nav-logo" />
            <span>CYVRA BidX</span>
          </div>
          <div className="landing__nav-links">
            <a href="#journey">How it works</a>
            <a href="#who">Who it is for</a>
            <a href="#trust">Trust</a>
            <Link to="/display-bid">Display Bid</Link>
            <Link to="/sell">Sell</Link>
            <Link to="/bid">Bid</Link>
            <Link to="/login" className="landing__nav-cta">
              Sign in
            </Link>
          </div>
        </nav>

        <div className="landing__hero">
          <img src="/logo.png" alt="CYVORIQ Solutions" className="landing__brand-mark" />
          <p className="landing__company">CYVORIQ SOLUTIONS PVT LTD</p>
          <p className="landing__portal">CYVRA BidX</p>
          <h1 className="landing__headline">
            Verify. Grade. Auction. Recover more from every IT asset.
          </h1>
          <p className="landing__subhead">
            India&apos;s trusted path for Home &amp; SOHO sellers and enterprise disposal —
            evidence-backed listings, remote authorization, and live bidding.
          </p>
          <div className="landing__cta-row">
            <Link to="/display-bid" className="landing__btn landing__btn--primary">
              Explore Display Bid
            </Link>
            <Link to="/sell" className="landing__btn landing__btn--secondary">
              Sell devices
            </Link>
            <Link to="/bid" className="landing__btn landing__btn--secondary">
              Bid on inventory
            </Link>
          </div>
        </div>
      </header>

      <section className="landing__band" id="journey">
        <div className="landing__container">
          <p className="landing__kicker">Individual journey</p>
          <h2 className="landing__section-heading">From registration to authorized auction</h2>
          <p className="landing__section-lead">
            One clear path — no take-it-or-leave-it instant quote. Upload your audit PDF and device
            media after KYC; admin authorizes remotely before anything goes live.
          </p>
          <ol className="landing__flow">
            <li>
              <strong>01 · Account &amp; KYC</strong>
              <span>Register with any email, complete OTP stub, submit KYC for admin approval.</span>
            </li>
            <li>
              <strong>02 · Device &amp; evidence</strong>
              <span>
                Add one device, open it, upload audit PDF + photos (video URL optional). Tools hub
                holds Erase/XCQC placeholders.
              </span>
            </li>
            <li>
              <strong>03 · Remote authorize</strong>
              <span>Admin grades the device and sets a Category × Grade tentative price range.</span>
            </li>
            <li>
              <strong>04 · Auction</strong>
              <span>List when authorized. Competing buyers bid; escrow settles in a later phase.</span>
            </li>
          </ol>
        </div>
      </section>

      <section className="landing__band landing__band--tint" id="who">
        <div className="landing__container">
          <p className="landing__kicker">Portals</p>
          <h2 className="landing__section-heading">Built for every side of the lifecycle</h2>
          <div className="landing__split landing__split--two">
            <div>
              <h3>Home / Individual</h3>
              <p>
                Sell or buy a single verified device. Full evidence upload, grade visibility, and
                marketplace bidding in one CYVRA BidX home portal.
              </p>
              <Link to="/register?type=individual">Create Individual account →</Link>
            </div>
            <div>
              <h3>Enterprise</h3>
              <p>
                Bulk IT asset disposal for corporates. Organization compliance and lot workflows
                continue expanding after Phase 1.
              </p>
              <Link to="/register?type=enterprise">Register enterprise →</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="landing__trust" id="trust">
        <div className="landing__container">
          <p className="landing__kicker">Trust layer</p>
          <h2 className="landing__section-heading">Evidence before every listing</h2>
          <p className="landing__section-lead">
            CYVORIQ SOLUTIONS PVT LTD designed CYVRA BidX for Indian sellers and buyers who need a
            clear chain of custody — not a black-box quote.
          </p>
          <ul className="landing__trust-list">
            <li>Audit PDF + photos reviewed before authorization</li>
            <li>Grade-linked tentative INR price ranges, admin can override</li>
            <li>Pre-escrow wallet until settlement partners go live</li>
            <li>DPDP-aligned handling posture for personal and device data</li>
          </ul>
        </div>
      </section>

      <section className="landing__cta-band">
        <div className="landing__container">
          <h2 className="landing__section-heading">Ready to recover more value?</h2>
          <p className="landing__section-lead">
            Join CYVRA BidX today — register with your email and walk the verified journey.
          </p>
          <div className="landing__cta-row">
            <Link to="/register?type=individual" className="landing__btn landing__btn--primary">
              Sell a device
            </Link>
            <Link to="/login" className="landing__btn landing__btn--secondary">
              Sign in
            </Link>
          </div>
        </div>
      </section>

      <footer className="landing__footer">
        <div className="landing__container landing__footer-row">
          <div className="landing__footer-brand">
            <img src="/logo.png" alt="" />
            <div>
              <strong>CYVORIQ SOLUTIONS PVT LTD</strong>
              <span>Portal: CYVRA BidX · India</span>
            </div>
          </div>
          <div className="landing__footer-right">
            <span>{new Date().getFullYear()}</span>
            <Link to="/terms">Terms</Link>
            <Link to="/privacy">Privacy</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
