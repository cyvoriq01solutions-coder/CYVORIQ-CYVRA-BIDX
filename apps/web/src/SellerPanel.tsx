import { useState } from "react";
import type { SellerProfile } from "@cyvra/shared";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

interface Props {
  accessToken: string | null;
}

export function SellerPanel({ accessToken }: Props) {
  const [displayName, setDisplayName] = useState("");
  const [profile, setProfile] = useState<SellerProfile | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function call(path: string, method: string, body?: unknown) {
    const res = await fetch(`${API_URL}/api/v1/seller${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error?.message ?? `Request failed (${res.status})`);
    return json.data as SellerProfile;
  }

  async function handleCreate() {
    setMessage(null);
    try {
      const result = await call("/", "POST", { displayName });
      setProfile(result);
      setMessage("Seller profile created.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to create profile");
    }
  }

  async function handleGetMe() {
    setMessage(null);
    try {
      const result = await call("/me", "GET");
      setProfile(result);
      setMessage("Loaded profile.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to load profile");
    }
  }

  async function handleSubmitKyc() {
    setMessage(null);
    try {
      const result = await call("/me/kyc/submit", "POST");
      setProfile(result);
      setMessage(`KYC status is now ${result.kycStatus}.`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to submit KYC");
    }
  }

  if (!accessToken) {
    return (
      <section style={{ marginTop: "2rem", borderTop: "1px solid #ddd", paddingTop: "1rem" }}>
        <h2 style={{ fontSize: "1.1rem" }}>Seller module</h2>
        <p style={{ color: "#666", fontSize: "0.9rem" }}>
          Register or log in above as role SELLER or CORPORATE first — this panel needs an access
          token.
        </p>
      </section>
    );
  }

  return (
    <section style={{ marginTop: "2rem", borderTop: "1px solid #ddd", paddingTop: "1rem" }}>
      <h2 style={{ fontSize: "1.1rem" }}>Seller module — manual test panel</h2>
      <p style={{ color: "#666", fontSize: "0.9rem" }}>
        Self-service only. KYC approve/reject is admin-only — test those with curl (see README).
      </p>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", maxWidth: 320 }}>
        <input
          type="text"
          placeholder="display name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
        />
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button onClick={handleCreate}>Create profile</button>
          <button onClick={handleGetMe}>Get my profile</button>
          <button onClick={handleSubmitKyc} disabled={!profile}>
            Submit KYC
          </button>
        </div>
      </div>

      {message && <p style={{ marginTop: "0.75rem" }}>{message}</p>}
      {profile && (
        <pre style={{ fontSize: "0.8rem", background: "#f5f5f5", padding: "0.5rem" }}>
          {JSON.stringify(profile, null, 2)}
        </pre>
      )}
    </section>
  );
}
