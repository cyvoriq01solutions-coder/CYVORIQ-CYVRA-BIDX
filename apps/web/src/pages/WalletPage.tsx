import { useEffect, useState } from "react";
import type { WalletDetail } from "@cyvra/shared";
import { apiFetch } from "../lib/api.js";

/** Authenticated buyer/seller/corporate pre-escrow wallet balance and ledger page. */
export function MyWalletPage() {
  const [wallet, setWallet] = useState<WalletDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void apiFetch<WalletDetail>("/api/v1/wallets/me")
      .then(setWallet)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load wallet"));
  }, []);

  return (
    <div className="portal-page">
      <header className="portal-page__header">
        <div>
          <p className="portal-kicker">CYVRA Accounts · Pre-Escrow</p>
          <h1>My wallet</h1>
          <p className="portal-lead">
            Internal pre-escrow balance managed by CYVORIQ Accounts for verified bidding and payout
            settlements.
          </p>
        </div>
      </header>
      {error && <p className="portal-alert">{error}</p>}

      {wallet && (
        <>
          <div className="portal-cards">
            <article className="portal-card">
              <h2>Available balance</h2>
              <p className="portal-stat">
                ₹{wallet.balance} {wallet.currency}
              </p>
            </article>
            <article className="portal-card">
              <h2>Wallet status</h2>
              <p className="portal-stat">{wallet.status}</p>
            </article>
          </div>

          <section className="portal-section">
            <h2>Recent ledger activity</h2>
            <div className="portal-table-wrap">
              <table className="portal-table">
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
                  {(wallet.transactions ?? []).map((tx) => (
                    <tr key={tx.id}>
                      <td>{new Date(tx.createdAt).toLocaleString()}</td>
                      <td>{tx.type}</td>
                      <td>₹{tx.amount}</td>
                      <td>₹{tx.balanceAfter}</td>
                      <td>{tx.reason}</td>
                      <td>{tx.reference ?? "—"}</td>
                    </tr>
                  ))}
                  {(!wallet.transactions || wallet.transactions.length === 0) && (
                    <tr>
                      <td colSpan={6}>No wallet transactions recorded yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
