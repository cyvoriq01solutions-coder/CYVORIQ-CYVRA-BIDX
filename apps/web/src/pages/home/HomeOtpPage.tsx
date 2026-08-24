import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext.js";
import { ApiClientError } from "../../lib/api.js";

export function HomeOtpPage() {
  const { user, lastOtpStub, verifyOtp, portalPathFor } = useAuth();
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user?.otpVerified) {
    return (
      <div className="portal-page">
        <h1>Phone verified</h1>
        <p className="portal-lead">OTP stub already completed for this account.</p>
        <Link className="portal__btn portal__btn--primary" to={portalPathFor(user.role)}>
          Continue to dashboard
        </Link>
      </div>
    );
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const next = await verifyOtp(code.trim());
      navigate(portalPathFor(next.role), { replace: true });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "OTP verification failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="portal-page portal-page--narrow">
      <p className="portal-kicker">Step 2 · Email verification</p>
      <h1>Check your inbox</h1>
      <p className="portal-lead">
        {lastOtpStub
          ? "Email delivery is not configured in this environment. Use the demo code below, or enter 000000."
          : "We sent a 6-digit code to your email. Enter it below to continue."}
      </p>
      {lastOtpStub && (
        <p className="portal-alert portal-alert--info">
          Demo stub code for this registration: <strong>{lastOtpStub}</strong>
        </p>
      )}
      {error && <p className="portal-alert">{error}</p>}
      <form className="portal-form" onSubmit={onSubmit}>
        <label>
          6-digit code
          <input
            required
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="000000"
          />
        </label>
        <button className="portal__btn portal__btn--primary" type="submit" disabled={busy}>
          {busy ? "Verifying…" : "Verify OTP"}
        </button>
      </form>
      <p className="portal-lead">
        You can skip later from Profile if needed — Phase 1 treats this as a readiness stub, not a
        hard lock for KYC.
      </p>
      <Link to="/app">Skip for now →</Link>
    </div>
  );
}
