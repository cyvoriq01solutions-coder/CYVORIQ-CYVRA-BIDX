import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type { CodeDeliveryResult } from "@cyvra/shared";
import { apiFetch, ApiClientError } from "./api.js";

/** Reusable 2-step email-code password reset form shared across web, admin, and accounts portals. */
export function ForgotPasswordPage({
  kicker = "Account recovery",
  title = "Reset your password",
  backTo = "/login",
  backLabel = "Back to sign in",
  shellClass = "staff-auth",
  cardClass = "staff-auth__card",
  buttonClass = "staff-btn",
  errorClass = "staff-auth__error",
  infoClass = "staff-alert",
}: {
  kicker?: string;
  title?: string;
  backTo?: string;
  backLabel?: string;
  shellClass?: string;
  cardClass?: string;
  buttonClass?: string;
  errorClass?: string;
  infoClass?: string;
}) {
  const [step, setStep] = useState<"request" | "reset" | "done">("request");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [stubCode, setStubCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onRequest(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<CodeDeliveryResult>(
        "/api/v1/auth/password/forgot",
        { method: "POST", body: JSON.stringify({ email: email.trim() }) },
        { auth: false },
      );
      setStubCode(res.otpStub ?? null);
      setStep("reset");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not send reset code.");
    } finally {
      setBusy(false);
    }
  }

  async function onReset(e: FormEvent) {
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
    setBusy(true);
    try {
      await apiFetch(
        "/api/v1/auth/password/reset",
        {
          method: "POST",
          body: JSON.stringify({ email: email.trim(), code: code.trim(), password }),
        },
        { auth: false },
      );
      setStep("done");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Password reset failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={shellClass}>
      <div className={cardClass}>
        <img src="/logo.png" alt="CYVORIQ" style={{ height: 48, width: "auto" }} />
        <p style={{ margin: 0, textTransform: "uppercase", letterSpacing: "0.1em", fontSize: "0.75rem", fontWeight: 700 }}>
          {kicker}
        </p>
        <h1 style={{ margin: "0.25rem 0 0.5rem" }}>{title}</h1>

        {step === "request" && (
          <form onSubmit={onRequest} style={{ display: "grid", gap: "0.8rem" }}>
            <p style={{ margin: 0, fontSize: "0.92rem", opacity: 0.85 }}>
              Enter your registered email address and we will send a 6-digit reset code.
            </p>
            <label style={{ display: "grid", gap: "0.3rem" }}>
              Email
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </label>
            {error && <p className={errorClass}>{error}</p>}
            <button className={buttonClass} type="submit" disabled={busy}>
              {busy ? "Sending…" : "Send reset code"}
            </button>
          </form>
        )}

        {step === "reset" && (
          <form onSubmit={onReset} style={{ display: "grid", gap: "0.8rem" }}>
            <p style={{ margin: 0, fontSize: "0.92rem", opacity: 0.85 }}>
              Enter the 6-digit code sent to <strong>{email}</strong> and choose a new password.
            </p>
            {stubCode && (
              <p className={infoClass}>
                Test-mode reset code: <strong>{stubCode}</strong>
              </p>
            )}
            <label style={{ display: "grid", gap: "0.3rem" }}>
              6-digit code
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
            <label style={{ display: "grid", gap: "0.3rem" }}>
              New password (8+ chars)
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <label style={{ display: "grid", gap: "0.3rem" }}>
              Confirm new password
              <input
                type="password"
                required
                minLength={8}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </label>
            {error && <p className={errorClass}>{error}</p>}
            <button className={buttonClass} type="submit" disabled={busy}>
              {busy ? "Updating…" : "Update password"}
            </button>
          </form>
        )}

        {step === "done" && (
          <div style={{ display: "grid", gap: "0.85rem" }}>
            <p className={infoClass}>Password updated. You can now sign in with your new password.</p>
            <Link className={buttonClass} to={backTo}>
              {backLabel}
            </Link>
          </div>
        )}

        {step !== "done" && (
          <p style={{ margin: "0.5rem 0 0", fontSize: "0.9rem" }}>
            <Link to={backTo}>&larr; {backLabel}</Link>
          </p>
        )}
      </div>
    </div>
  );
}
