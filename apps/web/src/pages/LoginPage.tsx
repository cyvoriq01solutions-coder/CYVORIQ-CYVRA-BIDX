import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PORTAL_URLS } from "@cyvra/staff-web";
import { portalPathFor, useAuth } from "../auth/AuthContext.js";
import { ApiClientError } from "../lib/api.js";

/** Shared public sign-in page parameterized for generic, seller, or bidder doors. */
export function LoginPage({
  kicker = "CYVRA BidX · CYVORIQ",
  title = "Sign in to your account",
  lead = "Access your CYVRA BidX workspace for device listings, bidding, or fleet management.",
  registerTo = "/register",
  forgotTo = "/forgot",
}: {
  kicker?: string;
  title?: string;
  lead?: string;
  registerTo?: string;
  forgotTo?: string;
}) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const user = await login(email.trim(), password);
      if (user.role === "ADMIN") {
        window.location.assign(PORTAL_URLS.admin);
        return;
      }
      if (user.role === "ACCOUNTS") {
        window.location.assign(PORTAL_URLS.accounts);
        return;
      }
      if (!user.otpVerified) {
        navigate("/verify-email", { replace: true });
        return;
      }
      navigate(portalPathFor(user.role), { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiClientError || err instanceof Error ? err.message : "Sign-in failed",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <Link to="/">
          <img src="/logo.png" alt="CYVORIQ" className="auth-card__logo" />
        </Link>
        <p className="portal-kicker">{kicker}</p>
        <h1>{title}</h1>
        <p className="auth-card__lead">{lead}</p>

        <form className="auth-form" onSubmit={onSubmit}>
          <label>
            Email address
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </label>
          <label>
            Password
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && <p className="auth-form__error">{error}</p>}
          <button className="portal__btn portal__btn--primary" type="submit" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <p className="auth-card__footer">
          <Link to={forgotTo}>Forgot password?</Link>
          {" · "}
          No account yet? <Link to={registerTo}>Create account</Link>
        </p>
        <p className="auth-card__footer">
          <Link to="/display-bid">Browse Display Bid</Link>
          {" · "}
          <Link to="/">Home</Link>
        </p>
      </div>
    </div>
  );
}
