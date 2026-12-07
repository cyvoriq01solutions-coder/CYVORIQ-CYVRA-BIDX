import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext.js";
import { ApiClientError } from "../../lib/api.js";

/** Email 6-digit OTP verification view supporting resend delivery and post-verify routing. */
export function HomeOtpPage({ shell = false }: { shell?: boolean }) {
  const { user, lastOtpStub, verifyOtp, resendOtp, portalPathFor } = useAuth();
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const updated = await verifyOtp(code.trim());
      navigate(portalPathFor(updated.role, updated.adminKind), { replace: true });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Invalid code");
    } finally {
      setBusy(false);
    }
  }

  async function onResend() {
    setError(null);
    setInfo(null);
    setResending(true);
    try {
      const res = await resendOtp();
      setInfo(
        res.emailSent
          ? `A fresh 6-digit verification code was sent to ${user?.email}.`
          : "Verification code refreshed. Check below or server delivery logs.",
      );
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not resend OTP");
    } finally {
      setResending(false);
    }
  }

  const content = (
    <div className={shell ? "auth-card" : "portal-page portal-page--narrow"}>
      {shell && <img src="/logo.png" alt="CYVORIQ" className="auth-card__logo" />}
      <p className="portal-kicker">Email verification</p>
      <h1>Verify your email OTP</h1>
      <p className="portal-lead">
        Enter the 6-digit code sent to <strong>{user?.email ?? "your email"}</strong>.
      </p>
      {lastOtpStub && (
        <p className="portal-alert portal-alert--info" style={{ marginTop: "0.75rem" }}>
          Test-mode OTP: <strong>{lastOtpStub}</strong>
        </p>
      )}
      {info && (
        <p className="portal-alert portal-alert--info" style={{ marginTop: "0.75rem" }}>
          {info}
        </p>
      )}
      <form className="auth-form" onSubmit={onSubmit} style={{ marginTop: "1rem" }}>
        <label>
          6-digit verification code
          <input
            required
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="123456"
          />
        </label>
        {error && <p className="auth-form__error">{error}</p>}
        <div className="portal-page__actions">
          <button className="portal__btn portal__btn--primary" type="submit" disabled={busy}>
            {busy ? "Verifying…" : "Confirm OTP"}
          </button>
          <button
            type="button"
            className="portal__btn portal__btn--ghost"
            onClick={() => void onResend()}
            disabled={resending}
          >
            {resending ? "Sending…" : "Resend OTP"}
          </button>
        </div>
      </form>
      <p className="auth-card__footer">
        <Link to={user ? portalPathFor(user.role, user.adminKind) : "/app"}>
          Skip for now →
        </Link>
      </p>
    </div>
  );

  if (shell) {
    return <div className="auth-shell">{content}</div>;
  }
  return content;
}
