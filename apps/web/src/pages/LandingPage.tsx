import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import "../landing.css";

const FIXED_QUOTE = 18000;
const AUCTION_FINAL = 24500;

function useCountUp(target: number, durationMs = 1400) {
  const [value, setValue] = useState(FIXED_QUOTE);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      setValue(target);
      return;
    }

    const start = performance.now();
    function tick(now: number) {
      const progress = Math.min((now - start) / durationMs, 1);
      // ease-out cubic - fast start, settles near the final bid rather than
      // ticking linearly, which reads more like a real live auction closing
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(FIXED_QUOTE + (target - FIXED_QUOTE) * eased));
      if (progress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }, [target, durationMs]);

  return value;
}

function formatInr(amount: number): string {
  return `\u20B9${amount.toLocaleString("en-IN")}`;
}

export function LandingPage() {
  const liveBid = useCountUp(AUCTION_FINAL);
  const delta = Math.round(((AUCTION_FINAL - FIXED_QUOTE) / FIXED_QUOTE) * 100);

  return (
    <div className="landing">
      <div className="landing__container">
        <nav className="landing__nav">
          <img src="/logo.png" alt="CYVORIQ Solutions" className="landing__logo" />
          <div className="landing__nav-links">
            <a href="#how-it-works">How it works</a>
            <a href="#trust">Trust &amp; security</a>
            <a href="#enterprise">For enterprises</a>
            <Link to="/login" className="landing__nav-cta">
              Sign in
            </Link>
          </div>
        </nav>
      </div>

      <section className="landing__container landing__hero">
        <div>
          <div className="landing__eyebrow">CYVRA BidX · India</div>
          <h1 className="landing__headline">
            Your device deserves more than one number.
          </h1>
          <p className="landing__subhead">
            Every instant-quote app gives you one algorithm's take-it-or-leave-it price.
            CYVRA BidX puts your verified device in front of real, competing buyers —
            refurbishers, exporters, and enterprise procurement desks — and lets the
            highest bid win.
          </p>
          <div className="landing__cta-row">
            <Link to="/register?type=individual" className="landing__btn landing__btn--primary">
              Sell your device
            </Link>
            <Link to="/register?type=enterprise" className="landing__btn landing__btn--secondary">
              Start enterprise disposal
            </Link>
          </div>
        </div>

        <div className="landing__demo" aria-label="Example: fixed quote versus live auction">
          <div className="landing__demo-device">ThinkPad X1 Carbon · 16GB · Grade A</div>
          <div className="landing__demo-row landing__demo-row--flat">
            <span className="landing__demo-label">Typical instant-quote app</span>
            <span className="landing__demo-value">{formatInr(FIXED_QUOTE)}</span>
          </div>
          <div className="landing__demo-row landing__demo-row--live">
            <span className="landing__demo-label">CYVRA BidX — live auction</span>
            <span className="landing__demo-value">
              {formatInr(liveBid)}
              {liveBid === AUCTION_FINAL && (
                <span className="landing__demo-delta">+{delta}%</span>
              )}
            </span>
          </div>
        </div>
      </section>

      <section className="landing__problems">
        <div className="landing__container landing__problems-grid">
          <p className="landing__problem-quote">
            "One quote. No way to know if it's fair."
          </p>
          <p className="landing__problem-quote">
            "No proof your data was actually wiped."
          </p>
          <p className="landing__problem-quote">
            "No trace once you hand the device over."
          </p>
        </div>
      </section>

      <section className="landing__container landing__steps" id="how-it-works">
        <h2 className="landing__section-heading">How it works</h2>
        <div className="landing__steps-grid">
          <div>
            <div className="landing__step-num">01</div>
            <div className="landing__step-title">Verify</div>
            <p className="landing__step-desc">
              An AI-assisted scan and condition check runs before anything goes live.
              Unverified devices are never listed.
            </p>
          </div>
          <div>
            <div className="landing__step-num">02</div>
            <div className="landing__step-title">Bid</div>
            <p className="landing__step-desc">
              Verified buyers compete in a time-boxed auction. Highest valid bid wins,
              automatically.
            </p>
          </div>
          <div>
            <div className="landing__step-num">03</div>
            <div className="landing__step-title">Escrow</div>
            <p className="landing__step-desc">
              The winning bid is locked with a licensed payment partner — not a
              CYVORIQ-owned wallet — until you confirm receipt.
            </p>
          </div>
          <div>
            <div className="landing__step-num">04</div>
            <div className="landing__step-title">Settle</div>
            <p className="landing__step-desc">
              Courier pickup, OTP-verified handover, funds released. Every step logged.
            </p>
          </div>
        </div>
      </section>

      <section className="landing__container landing__paths">
        <div className="landing__path">
          <div className="landing__path-tag">Home &amp; individual sellers</div>
          <h3 className="landing__path-title">Selling one device</h3>
          <ul>
            <li>Single-device listing, gated by verification</li>
            <li>Live bidding among registered buyers</li>
            <li>Doorstep pickup once escrow is funded</li>
          </ul>
          <Link to="/register?type=individual" className="landing__btn landing__btn--secondary">
            List a device
          </Link>
        </div>
        <div className="landing__path" id="enterprise">
          <div className="landing__path-tag">Enterprise &amp; BFSI</div>
          <h3 className="landing__path-title">Disposing IT assets at scale</h3>
          <ul>
            <li>Bulk lot bidding across your entire asset register</li>
            <li>Compliance certificate pack for every completed lot</li>
            <li>Chain-of-custody logging built for audit</li>
          </ul>
          <Link to="/register?type=enterprise" className="landing__btn landing__btn--secondary">
            Register enterprise
          </Link>
        </div>
      </section>

      <section className="landing__trust" id="trust">
        <div className="landing__container landing__trust-grid">
          <span>AI-verified condition</span>
          <span>Escrow-protected payment</span>
          <span>DPDP-aligned data handling</span>
          <span>Full audit trail</span>
        </div>
      </section>

      <footer className="landing__container landing__footer">
        <span>CYVORIQ Solutions Pvt. Ltd. — CYVRA BidX</span>
        <span>India · {new Date().getFullYear()}</span>
      </footer>
    </div>
  );
}
