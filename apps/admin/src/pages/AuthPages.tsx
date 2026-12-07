import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ApiClientError, PORTAL_URLS } from "@cyvra/staff-web";
import { useAuth } from "../auth.js";

/** Sign-in view for authorized CYVORIQ Admin staff. */
export function AdminLoginPage() {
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
        <h1>Admin portal</h1>
        <p className="staff-auth__lead">
          Authorized @cyvoriq.in / @cyvoriq.com staff only. Super Admin can authorize additional
          emails from the Staff desk.
        </p>
        <label>
          Work email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@cyvoriq.com"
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
          <a href={PORTAL_URLS.accounts}>CYVRA Accounts</a>
          {" · "}
          <a href={PORTAL_URLS.web}>CYVRA BidX</a>
        </p>
      </form>
    </div>
  );
}

/** Allowlist-gated registration view for new CYVORIQ Admin staff seats. */
export function AdminRegisterPage() {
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
        <p className="staff-auth__kicker">Staff registration</p>
        <h1>Create admin account</h1>
        <p className="staff-auth__lead">
          Only emails on the Super Admin allowlist can register. Accounts staff are routed to{" "}
          <a href={PORTAL_URLS.accounts}>CYVRA Accounts</a>.
        </p>
        <label>
          Authorized work email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@cyvoriq.in"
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
          {busy ? "Creating…" : "Create staff account"}
        </button>
        <p className="staff-auth__foot">
          Already registered? <Link to="/login">Sign in</Link>
        </p>
      </form>
    </div>
  );
}
