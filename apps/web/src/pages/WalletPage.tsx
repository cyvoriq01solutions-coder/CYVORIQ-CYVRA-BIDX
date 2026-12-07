import { useEffect, useState } from "react";
import type { WalletDetail } from "@cyvra/shared";
import { apiFetch } from "../lib/api.js";

/** Authenticated buyer/seller/corporate pre-escrow wallet balance, bid holds, and ledger page. */
export function MyWalletPage() {
  const [wallet, setWallet] = useState<WalletDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void apiFetch<WalletDetail>("/api/v1/wallets/me")
      .then(setWallet)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load wallet"));
  }, []);

  const available = wallet?.availableBalance ?? wallet?.balance ?? "0.00";
  const held = wallet?.heldBalance ?? "0.00";

  return (
    <div className="portal-page">
      <header className="portal-page__header">
        <div>
          <p className="portal-kicker">CYVRA Accounts · Pre-Escrow</p>
          <h1>My wallet &amp; bid holds</h1>
          <p className="portal-lead">
            Internal pre-escrow ledger operated by CYVORIQ Accounts. Active highest bids lock
            escrow holds automatically and release them immediately if outbid.
          </p>
        </div>
      </header>
      {error && <p className="portal-alert">{error}</p>}

      {wallet && (
        <>
          <div className="portal-cards">
            <article className="portal-card">
              <h2>Available to bid / spend</h2>
              <p className="portal-stat">
                ₹{available} {wallet.currency}
              </p>
            </article>
            <article className="portal-card">
              <h2>Held on active bids</h2>
              <p className="portal-stat">
                ₹{held} {wallet.currency}
              </p>
            </article>
            <article className="portal-card">
              <h2>Total ledger balance</h2>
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
            <h2>Transaction ledger</h2>
            <div tabIndex={0} role="region" aria-label="My wallet ledger" className="portal-table-wrap">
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
