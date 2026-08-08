import { FormEvent, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import type { UserRole } from "@cyvra/shared";
import { useAuth, portalPathFor } from "../auth/AuthContext.js";
import { ApiClientError } from "../lib/api.js";

type AccountType = "individual" | "buyer" | "enterprise";

function roleForType(t: AccountType): Exclude<UserRole, "ADMIN"> {
  if (t === "enterprise") return "CORPORATE";
  if (t === "buyer") return "BUYER";
  return "SELLER";
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const initialType = useMemo<AccountType>(() => {
    const q = params.get("type");
    if (q === "enterprise" || q === "buyer" || q === "individual") return q;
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
        <p className="auth-card__lead">Choose how you want to use the platform.</p>

        <div className="auth-type-grid" role="radiogroup" aria-label="Account type">
          {(
            [
              {
                id: "individual" as const,
                title: "Individual seller",
                desc: "Sell your personal device securely.",
              },
              {
                id: "buyer" as const,
                title: "Buyer",
                desc: "Explore and bid on verified assets.",
              },
              {
                id: "enterprise" as const,
                title: "Enterprise",
                desc: "Manage organizational IT asset recovery.",
              },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={
                accountType === opt.id ? "auth-type is-selected" : "auth-type"
              }
              onClick={() => setAccountType(opt.id)}
              aria-pressed={accountType === opt.id}
            >
              <strong>{opt.title}</strong>
              <span>{opt.desc}</span>
            </button>
          ))}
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
            Mobile number (optional)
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
