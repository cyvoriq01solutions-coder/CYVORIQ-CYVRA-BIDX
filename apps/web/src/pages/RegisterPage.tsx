import { FormEvent, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth, portalPathFor } from "../auth/AuthContext.js";
import { ApiClientError } from "../lib/api.js";

type AccountType = "individual" | "enterprise";

function roleForType(t: AccountType): "INDIVIDUAL" | "CORPORATE" {
  return t === "enterprise" ? "CORPORATE" : "INDIVIDUAL";
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const initialType = useMemo<AccountType>(() => {
    const q = params.get("type");
    if (q === "enterprise") return "enterprise";
    return "individual";
  }, [params]);

  const [accountType, setAccountType] = useState<AccountType>(initialType);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [otpHint, setOtpHint] = useState<string | null>(null);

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
      setError("Please accept the terms to continue.");
      return;
    }
    setBusy(true);
    try {
      const user = await register({
        email: email.trim(),
        password,
        role: roleForType(accountType),
        phone: phone.trim() || undefined,
      });
      setOtpHint("OTP stub active — use code 000000 on the next screen if prompted.");
      navigate(portalPathFor(user.role), { replace: true });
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
        <Link to="/" className="auth-card__brand">
          <img src="/logo.png" alt="CYVORIQ Solutions" />
        </Link>
        <h1>Create your CYVORIQ account</h1>
        <p className="auth-card__lead">
          Individual (Home / SOHO) for single devices, or Enterprise for bulk recovery.
        </p>

        <div className="auth-type-grid" role="radiogroup" aria-label="Account type">
          <button
            type="button"
            className={accountType === "individual" ? "auth-type is-selected" : "auth-type"}
            onClick={() => setAccountType("individual")}
            aria-pressed={accountType === "individual"}
          >
            <strong>Individual (Home / SOHO)</strong>
            <span>Sell or buy a single verified device securely.</span>
          </button>
          <button
            type="button"
            className={accountType === "enterprise" ? "auth-type is-selected" : "auth-type"}
            onClick={() => setAccountType("enterprise")}
            aria-pressed={accountType === "enterprise"}
          >
            <strong>Enterprise</strong>
            <span>Bulk IT asset disposal or corporate buying.</span>
          </button>
        </div>

        <form className="auth-form" onSubmit={onSubmit}>
          <label>
            Email address
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            Mobile number (optional — OTP stub)
            <input
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </label>
          <div className="auth-form__row">
            <label>
              Password
              <input
                type="password"
                autoComplete="new-password"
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
                autoComplete="new-password"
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
            I accept the CYVORIQ terms and privacy policy.
          </label>
          {error && <p className="auth-form__error">{error}</p>}
          {otpHint && <p className="portal-lead">{otpHint}</p>}
          <button className="portal__btn portal__btn--primary" type="submit" disabled={busy}>
            {busy ? "Creating account…" : "Create account"}
          </button>
        </form>
        <p className="auth-card__footer">
          Already registered? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
