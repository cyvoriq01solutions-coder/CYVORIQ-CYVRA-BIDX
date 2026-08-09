import { FormEvent, useEffect, useState } from "react";
import type { Wallet } from "@cyvra/shared";
import { apiFetch, ApiClientError } from "../../lib/api.js";

interface WalletRow {
  id: string;
  userId: string;
  balance: string;
  currency: string;
  status: string;
  user?: { id: string; email: string; role: string };
  transactions?: Array<{
    id: string;
    type: string;
    amount: string;
    balanceAfter: string;
    reason: string;
    createdAt: string;
  }>;
}

export function AccountsDashboard() {
  const [wallets, setWallets] = useState<WalletRow[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [amount, setAmount] = useState("1000");
  const [reason, setReason] = useState("Manual adjustment");
  const [type, setType] = useState<"CREDIT" | "DEBIT">("CREDIT");

  async function refresh() {
    const list = await apiFetch<WalletRow[]>("/api/v1/wallets");
    setWallets(list);
  }

  useEffect(() => {
    void refresh().catch((err) =>
      setMessage(err instanceof Error ? err.message : "Failed to load wallets"),
    );
  }, []);

  async function adjust(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    try {
      await apiFetch("/api/v1/wallets/adjust", {
        method: "POST",
        body: JSON.stringify({ email, type, amount: Number(amount), reason }),
      });
      await refresh();
      setMessage(`${type} applied to ${email}`);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Adjust failed");
    }
  }

  return (
    <div className="portal-page">
      <header className="portal-page__header">
        <div>
          <p className="portal-kicker">CYVORIQ Accounts</p>
          <h1>Wallet operations</h1>
          <p className="portal-lead">
            Pre-escrow internal wallets. Credit/debit until the licensed escrow account is
            integrated.
          </p>
        </div>
      </header>
      {message && <p className="portal-alert">{message}</p>}

      <form className="portal-form" onSubmit={adjust}>
        <h2>Adjust wallet</h2>
        <div className="portal-form__grid">
          <label>
            User email
            <input required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label>
            Type
            <select value={type} onChange={(e) => setType(e.target.value as "CREDIT" | "DEBIT")}>
              <option value="CREDIT">CREDIT</option>
              <option value="DEBIT">DEBIT</option>
            </select>
          </label>
          <label>
            Amount (INR)
            <input required value={amount} onChange={(e) => setAmount(e.target.value)} />
          </label>
          <label className="portal-form__full">
            Reason
            <input required value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
        </div>
        <button className="portal__btn portal__btn--primary" type="submit">
          Post transaction
        </button>
      </form>

      <div className="portal-table-wrap">
        <table className="portal-table">
          <thead>
            <tr>
              <th>User</th>
              <th>Balance</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {wallets.map((w) => (
              <tr key={w.id}>
                <td>
                  {w.user?.email ?? w.userId}
                  <div className="muted">{w.user?.role}</div>
                </td>
                <td>
                  ₹{w.balance} {w.currency}
                </td>
                <td>{w.status}</td>
              </tr>
            ))}
            {wallets.length === 0 && (
              <tr>
                <td colSpan={3}>No wallets yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// silence unused type import if tree-shaken oddly
export type { Wallet };
