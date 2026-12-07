import { useEffect, useState } from "react";
import type { Auction } from "@cyvra/shared";
import { apiFetch, ApiClientError } from "./api.js";

/** Shared staff auction control & pre-escrow settlement execution panel. */
export function SettlementsPanel({
  kicker = "Marketplace & Escrow Clearing",
  title = "Auction control & settlements",
  lead = "Close finished auctions cleanly and settle winning bids into seller payouts minus any deferred CYVRA ERASE add-on fee.",
  allowClose = true,
  allowSettle = true,
}: {
  kicker?: string;
  title?: string;
  lead?: string;
  allowClose?: boolean;
  allowSettle?: boolean;
}) {
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function refresh() {
    setAuctions(await apiFetch<Auction[]>("/api/v1/auctions"));
  }

  useEffect(() => {
    void refresh().catch((err) => setMessage(err instanceof Error ? err.message : "Load failed"));
  }, []);

  async function runAction(auctionId: string, action: "close" | "settle") {
    setMessage(null);
    setBusyId(auctionId);
    try {
      await apiFetch(`/api/v1/auctions/${auctionId}/${action}`, { method: "POST" });
      await refresh();
      setMessage(
        action === "close"
          ? `Auction ${auctionId.slice(0, 8)} closed.`
          : `Auction ${auctionId.slice(0, 8)} settled cleanly.`,
      );
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : `Failed to ${action} auction`);
    } finally {
      setBusyId(null);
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
        <button
          type="button"
          className="staff-btn staff-btn--ghost"
          onClick={() => void refresh()}
        >
          Refresh
        </button>
      </header>
      {message && <p className="staff-alert">{message}</p>}

      <div tabIndex={0} role="region" aria-label="Auction settlements table" className="staff-table-wrap">
        <table className="staff-table">
          <thead>
            <tr>
              <th>Lot ID</th>
              <th>Status</th>
              <th>Reserve / Highest Bid</th>
              <th>Settlement &amp; Fees</th>
              <th>Ends</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {auctions.map((a) => (
              <tr key={a.id}>
                <td>
                  <code>{a.id.slice(0, 8)}</code>
                </td>
                <td>
                  <span
                    className={`staff-pill ${
                      a.status === "PUBLISHED" ? "staff-pill--ok" : "staff-pill--diag"
                    }`}
                  >
                    {a.status}
                  </span>
                </td>
                <td>
                  Reserve ₹{a.reservePrice}
                  <div style={{ fontSize: "0.8rem", opacity: 0.85 }}>
                    High: {a.currentHighestBid ? `₹${a.currentHighestBid}` : "No bids"}
                  </div>
                </td>
                <td>
                  <strong>{a.settlementStatus ?? "PENDING"}</strong>
                  {a.settledAt && (
                    <div style={{ fontSize: "0.78rem", opacity: 0.85 }}>
                      Payout ₹{a.sellerPayoutInr ?? "0.00"} · Add-on ₹{a.addonFeeInr ?? "0.00"}
                    </div>
                  )}
                </td>
                <td>{new Date(a.endTime).toLocaleString()}</td>
                <td className="staff-page__actions">
                  {allowClose && a.status === "PUBLISHED" && (
                    <button
                      type="button"
                      className="staff-btn staff-btn--ghost"
                      disabled={busyId === a.id}
                      onClick={() => void runAction(a.id, "close")}
                    >
                      Close lot
                    </button>
                  )}
                  {allowSettle &&
                    a.status === "CLOSED" &&
                    a.settlementStatus !== "SETTLED" &&
                    a.settlementStatus !== "WAIVED" && (
                      <button
                        type="button"
                        className="staff-btn"
                        disabled={busyId === a.id}
                        onClick={() => void runAction(a.id, "settle")}
                      >
                        Execute settlement
                      </button>
                    )}
                </td>
              </tr>
            ))}
            {auctions.length === 0 && (
              <tr>
                <td colSpan={6}>No auctions found.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
