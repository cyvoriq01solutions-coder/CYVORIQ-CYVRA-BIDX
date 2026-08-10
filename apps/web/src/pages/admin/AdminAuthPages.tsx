import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext.js";
import { ApiClientError } from "../../lib/api.js";
import "../../admin.css";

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
      navigate("/admin", { replace: true });
    } catch (err) {
      setError(err instanceof ApiClientError || err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-auth">
      <form className="admin-auth__card" onSubmit={onSubmit}>
        <img src="/logo.png" alt="CYVORIQ" className="admin-auth__logo" />
        <p className="admin-auth__kicker">CYVORIQ SOLUTIONS PVT LTD</p>
        <h1>Admin portal</h1>
        <p className="admin-auth__lead">
          Authorized @cyvoriq.in / @cyvoriq.com staff only. Super Admin must register first
          (ceo@cyvoriq.com), then authorize other emails.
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
        {error && <p className="admin-auth__error">{error}</p>}
        <button className="admin-auth__btn" type="submit" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
        <p className="admin-auth__foot">
          First time? <Link to="/admin/register">Register authorized staff</Link>
          {" · "}
          <Link to="/">Back to CYVRA BidX</Link>
        </p>
      </form>
    </div>
  );
}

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
      navigate("/admin", { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiClientError || err instanceof Error ? err.message : "Registration failed",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-auth">
      <form className="admin-auth__card" onSubmit={onSubmit}>
        <img src="/logo.png" alt="CYVORIQ" className="admin-auth__logo" />
        <p className="admin-auth__kicker">Staff registration</p>
        <h1>Create admin account</h1>
        <p className="admin-auth__lead">
          Only emails on the Super Admin allowlist can register. Bootstrap: ceo@cyvoriq.com (SUPER).
          Pre-seeded: techadmin@cyvoriq.com (TECH).
        </p>
        <label>
          Authorized work email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ceo@cyvoriq.com"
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
        {error && <p className="admin-auth__error">{error}</p>}
        <button className="admin-auth__btn" type="submit" disabled={busy}>
          {busy ? "Creating…" : "Create staff account"}
        </button>
        <p className="admin-auth__foot">
          Already registered? <Link to="/admin/login">Sign in</Link>
        </p>
      </form>
    </div>
  );
}
