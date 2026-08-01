import { useState } from "react";
import type { AuthResult, UserRole } from "@cyvra/shared";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

interface Props {
  onAuthenticated: (session: AuthResult) => void;
}

export function AuthPanel({ onAuthenticated }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("BUYER");
  const [session, setSession] = useState<AuthResult | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function call(path: string, body: unknown) {
    const res = await fetch(`${API_URL}/api/v1/auth${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.error?.message ?? `Request failed (${res.status})`);
    }
    return json.data as AuthResult;
  }

  async function handleRegister() {
    setMessage(null);
    try {
      const result = await call("/register", { email, password, role });
      setSession(result);
      onAuthenticated(result);
      setMessage(`Registered as ${result.user.role}. Tokens issued.`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Registration failed");
    }
  }

  async function handleLogin() {
    setMessage(null);
    try {
      const result = await call("/login", { email, password });
      setSession(result);
      onAuthenticated(result);
      setMessage("Logged in. Tokens issued.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Login failed");
    }
  }

  async function handleWhoAmI() {
    if (!session) return;
    setMessage(null);
    try {
      const res = await fetch(`${API_URL}/api/v1/auth/me`, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message ?? "Request failed");
      setMessage(`/me returned: ${json.data.email} (${json.data.role}, ${json.data.status})`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Request failed");
    }
  }

  return (
    <section style={{ marginTop: "2rem", borderTop: "1px solid #ddd", paddingTop: "1rem" }}>
      <h2 style={{ fontSize: "1.1rem" }}>Identity & Auth module — manual test panel</h2>
      <p style={{ color: "#666", fontSize: "0.9rem" }}>
        Requires Postgres running and migrated. Not a real signup UI — just enough to prove the
        register / login / me round-trip works end to end.
      </p>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", maxWidth: 320 }}>
        <input
          type="email"
          placeholder="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input
          type="password"
          placeholder="password (min 8 chars)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <select value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
          <option value="BUYER">BUYER</option>
          <option value="SELLER">SELLER</option>
          <option value="CORPORATE">CORPORATE</option>
        </select>

        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button onClick={handleRegister}>Register</button>
          <button onClick={handleLogin}>Login</button>
          <button onClick={handleWhoAmI} disabled={!session}>
            Call /me
          </button>
        </div>
      </div>

      {message && <p style={{ marginTop: "0.75rem" }}>{message}</p>}
      {session && (
        <p style={{ fontSize: "0.8rem", color: "#666" }}>
          Signed in as {session.user.email} · access token expires per JWT_ACCESS_TTL
        </p>
      )}
    </section>
  );
}
