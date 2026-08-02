import { useState } from "react";
import type { BuyerProfile } from "@cyvra/shared";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

interface Props {
  accessToken: string | null;
}

export function BuyerPanel({ accessToken }: Props) {
  const [displayName, setDisplayName] = useState("");
  const [profile, setProfile] = useState<BuyerProfile | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function call(path: string, method: string, body?: unknown) {
    const res = await fetch(`${API_URL}/api/v1/buyer${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error?.message ?? `Request failed (${res.status})`);
    return json.data as BuyerProfile;
  }

  async function handleCreate() {
    setMessage(null);
    try {
      const result = await call("/", "POST", { displayName });
      setProfile(result);
      setMessage("Buyer profile created.");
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

  if (!accessToken) {
    return (
      <section style={{ marginTop: "2rem", borderTop: "1px solid #ddd", paddingTop: "1rem" }}>
        <h2 style={{ fontSize: "1.1rem" }}>Buyer module</h2>
        <p style={{ color: "#666", fontSize: "0.9rem" }}>
          Register or log in above as role BUYER first — this panel needs an access token.
        </p>
      </section>
    );
  }

  return (
    <section style={{ marginTop: "2rem", borderTop: "1px solid #ddd", paddingTop: "1rem" }}>
      <h2 style={{ fontSize: "1.1rem" }}>Buyer module — manual test panel</h2>
      <p style={{ color: "#666", fontSize: "0.9rem" }}>
        No KYC gate in this module (unlike Seller) — buyers can participate as soon as a profile
        exists. That's a deliberate MVP simplification, documented in the README.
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
