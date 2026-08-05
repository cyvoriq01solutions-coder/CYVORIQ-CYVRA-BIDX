import { useState } from "react";
import type { OrganizationProfile } from "@cyvra/shared";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

interface Props {
  accessToken: string | null;
}

export function CorporatePanel({ accessToken }: Props) {
  const [legalName, setLegalName] = useState("");
  const [profile, setProfile] = useState<OrganizationProfile | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function call(path: string, method: string, body?: unknown) {
    const res = await fetch(`${API_URL}/api/v1/corporate${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error?.message ?? `Request failed (${res.status})`);
    return json.data as OrganizationProfile;
  }

  async function handleCreate() {
    setMessage(null);
    try {
      const result = await call("/", "POST", { legalName });
      setProfile(result);
      setMessage("Organization profile created.");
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

  async function handleSubmitCompliance() {
    setMessage(null);
    try {
      const result = await call("/me/compliance/submit", "POST");
      setProfile(result);
      setMessage(`Compliance status is now ${result.complianceStatus}.`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to submit compliance");
    }
  }

  if (!accessToken) {
    return (
      <section style={{ marginTop: "2rem", borderTop: "1px solid #ddd", paddingTop: "1rem" }}>
        <h2 style={{ fontSize: "1.1rem" }}>Corporate module</h2>
        <p style={{ color: "#666", fontSize: "0.9rem" }}>
          Register or log in above as role CORPORATE first — this panel needs an access token.
        </p>
      </section>
    );
  }

  return (
    <section style={{ marginTop: "2rem", borderTop: "1px solid #ddd", paddingTop: "1rem" }}>
      <h2 style={{ fontSize: "1.1rem" }}>Corporate module — manual test panel</h2>
      <p style={{ color: "#666", fontSize: "0.9rem" }}>
        Same pattern as Seller: compliance is a status flag here, not real GST/PAN verification
        yet. Department/Project/bulk-disposal concepts are deliberately deferred until the Device
        domain exists.
      </p>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", maxWidth: 320 }}>
        <input
          type="text"
          placeholder="legal organization name"
          value={legalName}
          onChange={(e) => setLegalName(e.target.value)}
        />
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button onClick={handleCreate}>Create profile</button>
          <button onClick={handleGetMe}>Get my profile</button>
          <button onClick={handleSubmitCompliance} disabled={!profile}>
            Submit compliance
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
