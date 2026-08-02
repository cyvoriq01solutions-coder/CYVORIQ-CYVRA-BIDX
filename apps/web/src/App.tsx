import { useEffect, useState } from "react";
import type { AuthResult, HealthStatus } from "@cyvra/shared";
import { AuthPanel } from "./AuthPanel.js";
import { BuyerPanel } from "./BuyerPanel.js";
import { SellerPanel } from "./SellerPanel.js";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

type DbHealth = { status: "ok" | "error"; database: string };

export function App() {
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
      <h1>CYVRA BidX</h1>
      <p style={{ color: "#666" }}>Foundation scaffold — this page exists to verify the stack.</p>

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
    </main>
  );
}
