import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ApiClientError, PORTAL_URLS } from "@cyvra/staff-web";
import { useAuth } from "../auth.js";

/** Sign-in view for authorized CYVORIQ Accounts staff and Super Admin. */
export function AccountsLoginPage() {
  const { loginAdmin } = useAuth();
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
      await loginAdmin(email.trim(), password);
      navigate("/desk", { replace: true });
    } catch (err) {
      setError(err instanceof ApiClientError || err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="staff-auth">
      <form className="staff-auth__card" onSubmit={onSubmit}>
        <img src="/logo.png" alt="CYVORIQ" className="staff-auth__logo" />
        <p className="staff-auth__kicker">CYVORIQ SOLUTIONS PVT LTD</p>
        <h1>Accounts desk</h1>
        <p className="staff-auth__lead">
          Restricted to authorized Accounts and Super Admin staff (@cyvoriq.in / @cyvoriq.com).
        </p>
        <label>
          Work email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="accounts@cyvoriq.in"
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
        {error && <p className="staff-auth__error">{error}</p>}
        <button className="staff-btn" type="submit" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
        <p className="staff-auth__foot">
          <Link to="/forgot">Forgot password?</Link>
          {" · "}
          <Link to="/register">Register authorized staff</Link>
        </p>
        <p className="staff-auth__foot">
          <a href={PORTAL_URLS.admin}>CYVRA Admin</a>
          {" · "}
          <a href={PORTAL_URLS.web}>CYVRA BidX</a>
        </p>
      </form>
    </div>
  );
}

/** Allowlist-gated registration view for new CYVORIQ Accounts staff seats. */
export function AccountsRegisterPage() {
  const { registerAdmin } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await registerAdmin(email.trim(), password);
      navigate("/desk", { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiClientError || err instanceof Error ? err.message : "Registration failed",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="staff-auth">
      <form className="staff-auth__card" onSubmit={onSubmit}>
        <img src="/logo.png" alt="CYVORIQ" className="staff-auth__logo" />
        <p className="staff-auth__kicker">Accounts registration</p>
        <h1>Claim staff seat</h1>
        <p className="staff-auth__lead">
          Your @cyvoriq.in or @cyvoriq.com email must first be authorized by a Super Admin on{" "}
          <a href={PORTAL_URLS.admin}>CYVRA Admin</a>.
        </p>
        <label>
          Authorized work email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="finance@cyvoriq.in"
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
        {error && <p className="staff-auth__error">{error}</p>}
        <button className="staff-btn" type="submit" disabled={busy}>
          {busy ? "Creating…" : "Create accounts user"}
        </button>
        <p className="staff-auth__foot">
          Already registered? <Link to="/login">Sign in</Link>
        </p>
      </form>
    </div>
  );
}
