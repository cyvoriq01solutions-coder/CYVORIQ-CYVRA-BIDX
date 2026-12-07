import { useEffect, useState } from "react";
import type { Auction } from "@cyvra/shared";
import { apiFetch } from "@cyvra/staff-web";

/** Live marketplace auctions oversight table for Admin staff. */
export function MarketplacePage() {
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void apiFetch<Auction[]>("/api/v1/auctions")
      .then(setAuctions)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load auctions"));
  }, []);

  return (
    <div className="staff-page">
      <div>
        <p className="staff-kicker">Auction floor</p>
        <h1>Marketplace oversight</h1>
        <p className="staff-lead">Monitor active reserve prices, bid increments, and highest offers across CYVRA BidX.</p>
      </div>
      {error && <p className="staff-alert">{error}</p>}
      <div className="staff-table-wrap">
        <table className="staff-table">
          <thead>
            <tr>
              <th>Lot ID</th>
              <th>Status</th>
              <th>Reserve price</th>
              <th>Highest bid</th>
              <th>Ends</th>
            </tr>
          </thead>
          <tbody>
            {auctions.map((a) => (
              <tr key={a.id}>
                <td>
                  <code>{a.id.slice(0, 8)}</code>
                </td>
                <td>{a.status}</td>
                <td>₹{a.reservePrice}</td>
                <td>{a.currentHighestBid ? `₹${a.currentHighestBid}` : "—"}</td>
                <td>{new Date(a.endTime).toLocaleString()}</td>
              </tr>
            ))}
            {auctions.length === 0 && (
              <tr>
                <td colSpan={5}>No auctions published yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
