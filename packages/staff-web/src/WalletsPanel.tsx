import { useEffect, useState, type FormEvent } from "react";
import type { WalletDetail } from "@cyvra/shared";
import { apiFetch, ApiClientError } from "./api.js";

/** Shared staff wallet ledger, credit/debit adjustment, and freeze/unfreeze panel. */
export function WalletsPanel({
  kicker = "CYVORIQ Accounts",
  title = "Wallet & ledger operations",
  lead = "Pre-escrow internal wallets. Adjust balances, inspect transaction ledgers, or freeze suspended accounts.",
}: {
  kicker?: string;
  title?: string;
  lead?: string;
}) {
  const [wallets, setWallets] = useState<WalletDetail[]>([]);
  const [selected, setSelected] = useState<WalletDetail | null>(null);
  const [email, setEmail] = useState("");
  const [type, setType] = useState<"CREDIT" | "DEBIT">("CREDIT");
  const [amount, setAmount] = useState("1000");
  const [reason, setReason] = useState("Manual adjustment");
  const [reference, setReference] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function refresh(inspectId?: string) {
    const list = await apiFetch<WalletDetail[]>("/api/v1/wallets");
    setWallets(list);
    const targetId = inspectId ?? selected?.id;
    if (targetId) {
      const detail = await apiFetch<WalletDetail>(`/api/v1/wallets/${targetId}`);
      setSelected(detail);
    }
  }

  useEffect(() => {
    void refresh().catch((err) =>
      setMessage(err instanceof Error ? err.message : "Failed to load wallets"),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function adjust(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    setBusy(true);
    try {
      const updated = await apiFetch<WalletDetail>("/api/v1/wallets/adjust", {
        method: "POST",
        body: JSON.stringify({
          email: email.trim(),
          type,
          amount: Number(amount),
          reason: reason.trim(),
          reference: reference.trim() || undefined,
        }),
      });
      await refresh(updated.id);
      setReference("");
      setMessage(`${type} of ₹${amount} applied to ${email.trim()}`);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Wallet adjustment failed");
    } finally {
      setBusy(false);
    }
  }

  async function inspectWallet(wallet: WalletDetail) {
    setMessage(null);
    try {
      const detail = await apiFetch<WalletDetail>(`/api/v1/wallets/${wallet.id}`);
      setSelected(detail);
      if (detail.user?.email) setEmail(detail.user.email);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Failed to load wallet ledger");
    }
  }

  async function toggleFreeze(wallet: WalletDetail) {
    setMessage(null);
    const action = wallet.status === "FROZEN" ? "unfreeze" : "freeze";
    try {
      await apiFetch<WalletDetail>(`/api/v1/wallets/${wallet.id}/${action}`, {
        method: "POST",
      });
      await refresh(selected?.id === wallet.id ? wallet.id : undefined);
      setMessage(
        `${wallet.user?.email ?? wallet.userId} wallet ${action === "freeze" ? "frozen" : "reactivated"}.`,
      );
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : `Failed to ${action} wallet`);
    }
  }

  return (
    <div className="staff-page">
      <header className="staff-page__header">
        <div>
          <p className="staff-kicker">{kicker}</p>
          <h1>{title}</h1>
          <p className="staff-lead">{lead}</p>
        </div>
      </header>
      {message && <p className="staff-alert">{message}</p>}

      <form className="staff-form" onSubmit={adjust}>
        <h2 style={{ margin: "0 0 0.25rem" }}>Post wallet adjustment</h2>
        <div className="staff-form__grid">
          <label>
            User email
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seller@example.com"
            />
          </label>
          <label>
            Entry type
            <select value={type} onChange={(e) => setType(e.target.value as "CREDIT" | "DEBIT")}>
              <option value="CREDIT">CREDIT</option>
              <option value="DEBIT">DEBIT</option>
            </select>
          </label>
          <label>
            Amount (INR)
            <input
              required
              type="number"
              min="1"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
          <label>
            Reference (optional)
            <input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="UTR / ticket ID"
            />
          </label>
          <label className="staff-form__full">
            Reason
            <input required value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
        </div>
        <div className="staff-page__actions">
          <button className="staff-btn" type="submit" disabled={busy}>
            {busy ? "Posting…" : "Post transaction"}
          </button>
        </div>
      </form>

      <div className="staff-table-wrap">
        <table className="staff-table">
          <thead>
            <tr>
              <th>User</th>
              <th>Role</th>
              <th>Balance / Held / Available</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {wallets.map((w) => (
              <tr key={w.id}>
                <td>{w.user?.email ?? w.userId}</td>
                <td>{w.user?.role ?? "—"}</td>
                <td>
                  <strong>
                    ₹{w.balance} {w.currency}
                  </strong>
                  <div style={{ fontSize: "0.78rem", opacity: 0.85 }}>
                    Held: ₹{w.heldBalance ?? "0.00"} · Avail: ₹{w.availableBalance ?? w.balance}
                  </div>
                </td>
                <td>
                  <span
                    className={`staff-pill ${
                      w.status === "FROZEN" ? "staff-pill--warn" : "staff-pill--ok"
                    }`}
                  >
                    {w.status}
                  </span>
                </td>
                <td className="staff-page__actions">
                  <button
                    type="button"
                    className="staff-btn staff-btn--ghost"
                    onClick={() => void inspectWallet(w)}
                  >
                    Ledger
                  </button>
                  <button
                    type="button"
                    className={`staff-btn ${
                      w.status === "FROZEN" ? "staff-btn--ghost" : "staff-btn--danger"
                    }`}
                    onClick={() => void toggleFreeze(w)}
                  >
                    {w.status === "FROZEN" ? "Unfreeze" : "Freeze"}
                  </button>
                </td>
              </tr>
            ))}
            {wallets.length === 0 && (
              <tr>
                <td colSpan={5}>No wallets created yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <section className="staff-form" aria-label="Selected wallet ledger">
          <header className="staff-page__header">
            <div>
              <p className="staff-kicker">Wallet ledger</p>
              <h2 style={{ margin: 0 }}>
                {selected.user?.email ?? selected.userId} · ₹{selected.balance} {selected.currency}{" "}
                (Held ₹{selected.heldBalance ?? "0.00"} · Avail ₹
                {selected.availableBalance ?? selected.balance})
              </h2>
            </div>
            <button
              type="button"
              className="staff-btn staff-btn--ghost"
              onClick={() => setSelected(null)}
            >
              Close ledger
            </button>
          </header>
          <div className="staff-table-wrap">
            <table className="staff-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Amount</th>
                  <th>Balance after</th>
                  <th>Reason</th>
                  <th>Reference</th>
                </tr>
              </thead>
              <tbody>
                {(selected.transactions ?? []).map((tx) => (
                  <tr key={tx.id}>
                    <td>{new Date(tx.createdAt).toLocaleString()}</td>
                    <td>{tx.type}</td>
                    <td>₹{tx.amount}</td>
                    <td>₹{tx.balanceAfter}</td>
                    <td>{tx.reason}</td>
                    <td>{tx.reference ?? "—"}</td>
                  </tr>
                ))}
                {(!selected.transactions || selected.transactions.length === 0) && (
                  <tr>
                    <td colSpan={6}>No transactions posted on this wallet yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
