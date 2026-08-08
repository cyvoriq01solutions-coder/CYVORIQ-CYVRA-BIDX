import { useEffect, useState } from "react";
import type { AuthResult, HealthStatus } from "@cyvra/shared";
import { Link } from "react-router-dom";
import { AuthPanel } from "../AuthPanel.js";
import { AuctionPanel } from "../AuctionPanel.js";
import { BuyerPanel } from "../BuyerPanel.js";
import { CorporatePanel } from "../CorporatePanel.js";
import { DevicePanel } from "../DevicePanel.js";
import { SellerPanel } from "../SellerPanel.js";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

type DbHealth = { status: "ok" | "error"; database: string };

export function ConsolePage() {
  const [apiHealth, setApiHealth] = useState<HealthStatus | null>(null);
  const [dbHealth, setDbHealth] = useState<DbHealth | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<AuthResult | null>(null);

  useEffect(() => {
    Promise.all([
      fetch(`${API_URL}/health`).then((r) => r.json()),
      fetch(`${API_URL}/health/db`).then((r) => r.json()),
    ])
      .then(([api, db]) => {
        setApiHealth(api);
        setDbHealth(db);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to reach API"));
  }, []);

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "2rem", maxWidth: 480 }}>
      <p style={{ marginBottom: "0.25rem" }}>
        <Link to="/">&larr; Back to cyvra.co.in</Link>
      </p>
      <h1>CYVRA BidX — test console</h1>
      <p style={{ color: "#666" }}>
        This is the working development console, not the final onboarding UI — it exists to
        prove the API and database are wired up correctly end to end.
      </p>

      <dl>
        <dt>API</dt>
        <dd>{apiHealth ? `✅ ${apiHealth.status} (${apiHealth.service})` : "checking..."}</dd>

        <dt>Database</dt>
        <dd>{dbHealth ? `${dbHealth.status === "ok" ? "✅" : "❌"} ${dbHealth.database}` : "checking..."}</dd>
      </dl>

      {error && <p style={{ color: "crimson" }}>Could not reach API: {error}</p>}

      <AuthPanel onAuthenticated={setSession} />
      <SellerPanel accessToken={session?.accessToken ?? null} />
      <BuyerPanel accessToken={session?.accessToken ?? null} />
      <CorporatePanel accessToken={session?.accessToken ?? null} />
      <DevicePanel accessToken={session?.accessToken ?? null} />
      <AuctionPanel accessToken={session?.accessToken ?? null} />
    </main>
  );
}
