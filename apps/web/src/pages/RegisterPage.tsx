import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.js";
import { ApiClientError } from "../lib/api.js";

type RegistrationRole = "INDIVIDUAL" | "BUYER" | "CORPORATE";

/** Shared registration form parameterized for Individual Sellers, Verified Buyers, and Corporate ITAD fleets. */
export function RegisterPage({
  defaultType,
  lockType = false,
  kicker = "CYVRA BidX · CYVORIQ",
  title = "Create your account",
  lead = "Verify your email with a 6-digit OTP immediately after registration.",
  loginTo = "/login",
}: {
  defaultType?: RegistrationRole;
  lockType?: boolean;
  kicker?: string;
  title?: string;
  lead?: string;
  loginTo?: string;
}) {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialType: RegistrationRole =
    defaultType ??
    (searchParams.get("type") === "enterprise" || searchParams.get("type") === "corporate"
      ? "CORPORATE"
      : searchParams.get("type") === "buyer"
        ? "BUYER"
        : "INDIVIDUAL");

  const [accountType, setAccountType] = useState<RegistrationRole>(initialType);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    if (!accepted) {
      setError("Please accept the Terms & Conditions and Privacy Policy.");
      return;
    }
    setBusy(true);
    try {
      await register({
        email: email.trim(),
        password,
        role: accountType,
        phone: phone.trim() || undefined,
      });
      navigate("/verify-email", { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiClientError || err instanceof Error ? err.message : "Registration failed",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="auth-card auth-card--wide">
        <Link to="/">
          <img src="/logo.png" alt="CYVORIQ" className="auth-card__logo" />
        </Link>
        <p className="portal-kicker">{kicker}</p>
        <h1>{title}</h1>
        <p className="auth-card__lead">{lead}</p>

        {!lockType && (
          <div className="auth-type-grid" role="radiogroup" aria-label="Account type">
            <button
              type="button"
              className={`auth-type ${accountType === "INDIVIDUAL" ? "is-selected" : ""}`}
              onClick={() => setAccountType("INDIVIDUAL")}
            >
              <strong>Individual Seller</strong>
              <span>Sell verified personal devices and track payouts.</span>
            </button>
            <button
              type="button"
              className={`auth-type ${accountType === "BUYER" ? "is-selected" : ""}`}
              onClick={() => setAccountType("BUYER")}
            >
              <strong>Verified Buyer</strong>
              <span>Qualify to bid on live CYVRA BidX auctions.</span>
            </button>
            <button
              type="button"
              className={`auth-type ${accountType === "CORPORATE" ? "is-selected" : ""}`}
              onClick={() => setAccountType("CORPORATE")}
            >
              <strong>Enterprise Fleet</strong>
              <span>Bulk corporate ITAD, GSTIN compliance, and auctions.</span>
            </button>
          </div>
        )}

        <form className="auth-form" onSubmit={onSubmit}>
          <label>
            Work or personal email
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
            />
          </label>
          <label>
            Mobile number (optional)
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
            />
          </label>
          <div className="auth-form__row">
            <label>
              Password (8+ characters)
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <label>
              Confirm password
              <input
                type="password"
                required
                minLength={8}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </label>
          </div>
          <label className="auth-form__check">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
            />
            <span>
              I accept the <Link to="/terms">Terms & Conditions</Link> and{" "}
              <Link to="/privacy">Privacy Policy</Link>.
            </span>
          </label>
          {error && <p className="auth-form__error">{error}</p>}
          <button className="portal__btn portal__btn--primary" type="submit" disabled={busy}>
            {busy ? "Creating account…" : "Create account & send OTP"}
          </button>
        </form>

        <p className="auth-card__footer">
          Already registered? <Link to={loginTo}>Sign in</Link>
        </p>
      </div>
    </div>
  );
}
