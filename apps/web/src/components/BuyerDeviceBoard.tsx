import { useEffect, useMemo, useState } from "react";
import type { BuyerDeviceFeedItem } from "@cyvra/shared";
import { apiFetch, ApiClientError } from "../lib/api.js";

function formatInr(value: string | null | undefined): string {
  if (!value) return "—";
  const n = Number(value);
  return Number.isFinite(n) ? `₹${n.toLocaleString("en-IN")}` : value;
}

/** Row-and-column seller device directory visible to registered buyers with verified seller details and live bid action. */
export function BuyerDeviceBoard({
  canBid,
  onBidPlaced,
}: {
  canBid: boolean;
  onBidPlaced?: () => void | Promise<void>;
}) {
  const [items, setItems] = useState<BuyerDeviceFeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("ALL");
  const [eraseOnly, setEraseOnly] = useState(false);
  const [bidAmount, setBidAmount] = useState<Record<string, string>>({});

  async function refresh() {
    setLoading(true);
    try {
      setItems(await apiFetch<BuyerDeviceFeedItem[]>("/api/v1/devices/buyer-feed"));
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not load listed seller devices");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return items.filter((item) => {
      if (category !== "ALL" && item.category !== category) return false;
      if (eraseOnly && !item.eraseCertified) return false;
      if (!term) return true;
      return [
        item.manufacturer,
        item.model,
        item.serialNumber,
        item.conditionNotes,
        item.accessories,
        item.sellerName,
        item.sellerCity,
        item.sellerState,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(term);
    });
  }, [items, q, category, eraseOnly]);

  async function submitBid(auctionId: string) {
    setMessage(null);
    try {
      await apiFetch(`/api/v1/auctions/${auctionId}/bids`, {
        method: "POST",
        body: JSON.stringify({ amount: bidAmount[auctionId] }),
      });
      setBidAmount((prev) => ({ ...prev, [auctionId]: "" }));
      await refresh();
      await onBidPlaced?.();
      setMessage("Bid placed and wallet hold updated.");
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Bid failed");
    }
  }

  return (
    <section className="portal-section" aria-label="Registered seller devices catalog">
      <div className="portal-page__header" style={{ marginBottom: "1rem" }}>
        <div>
          <p className="portal-kicker">Verified Seller Inventory</p>
          <h2 style={{ margin: "0.15rem 0 0.25rem" }}>
            Seller uploaded devices &amp; customer details ({filtered.length})
          </h2>
          <p className="portal-lead">
            Browse all devices uploaded individually or via bulk CSV by registered Individual and
            Corporate sellers, including condition notes, accessories, verification seals, and live
            bidding.
          </p>
        </div>
        <button
          type="button"
          className="portal__btn portal__btn--ghost"
          onClick={() => void refresh()}
          disabled={loading}
        >
          {loading ? "Refreshing…" : "Refresh list"}
        </button>
      </div>

      {message && <p className="portal-alert portal-alert--info">{message}</p>}

      <div className="portal-form" style={{ marginBottom: "1rem" }}>
        <div className="portal-form__grid">
          <label>
            Search devices or sellers
            <input
              type="search"
              placeholder="Brand, model, serial, seller name, city…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
          <label>
            Category
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="ALL">All categories</option>
              {["LAPTOP", "DESKTOP", "MOBILE", "TABLET", "SERVER", "NETWORKING", "PERIPHERAL"].map(
                (c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ),
              )}
            </select>
          </label>
          <label className="auth-form__check" style={{ alignSelf: "end", paddingBottom: "0.4rem" }}>
            <input
              type="checkbox"
              checked={eraseOnly}
              onChange={(e) => setEraseOnly(e.target.checked)}
            />
            <span>CYVRA Erase™ Sanitized only</span>
          </label>
        </div>
      </div>

      <div
        tabIndex={0}
        role="region"
        aria-label="Seller uploaded devices list for buyers"
        className="portal-table-wrap"
      >
        <table className="portal-table">
          <thead>
            <tr>
              <th>Device &amp; Serial</th>
              <th>Condition notes &amp; Accessories</th>
              <th>Seller / Customer Details</th>
              <th>Status &amp; Verification</th>
              <th>Auction &amp; Bid</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((item) => {
              const isLive = item.auctionId && item.auctionStatus === "PUBLISHED";
              const minNextBid =
                item.currentHighestBid && item.bidIncrement
                  ? Number(item.currentHighestBid) + Number(item.bidIncrement)
                  : Number(item.reservePrice ?? 0);
              return (
                <tr key={item.deviceId}>
                  <td>
                    <strong>
                      {item.manufacturer} {item.model}
                    </strong>
                    <div className="muted">
                      {item.category}
                      {item.serialNumber ? ` · S/N: ${item.serialNumber}` : ""}
                    </div>
                  </td>
                  <td>
                    <div>{item.conditionNotes || "—"}</div>
                    {item.accessories && <div className="muted">Accessories: {item.accessories}</div>}
                  </td>
                  <td>
                    <strong>{item.sellerName}</strong>
                    <div className="muted">
                      {item.sellerType}
                      {[item.sellerCity, item.sellerState].filter(Boolean).length > 0
                        ? ` · ${[item.sellerCity, item.sellerState].filter(Boolean).join(", ")}`
                        : ""}
                    </div>
                    <div className="trust-badges" style={{ marginTop: "0.25rem" }}>
                      {item.sellerVerified && (
                        <span className="trust-badge trust-badge--erase">Verified Seller</span>
                      )}
                      {item.sellerGstVerified && (
                        <span className="trust-badge trust-badge--diag">GST Registered</span>
                      )}
                    </div>
                  </td>
                  <td>
                    <span className={`status-pill status-pill--${item.status.toLowerCase()}`}>
                      {item.status}
                    </span>
                    {item.grade && (
                      <div className="muted">
                        Grade {item.grade}
                        {item.priceRangeMin && item.priceRangeMax
                          ? ` · ${formatInr(item.priceRangeMin)}–${formatInr(item.priceRangeMax)}`
                          : ""}
                      </div>
                    )}
                    <div className="trust-badges" style={{ marginTop: "0.25rem" }}>
                      {item.diagnosticVerified && (
                        <span className="trust-badge trust-badge--diag">XCQC Verified</span>
                      )}
                      {item.eraseCertified && (
                        <span className="trust-badge trust-badge--erase">CYVRA Erase™</span>
                      )}
                    </div>
                  </td>
                  <td>
                    {isLive && item.auctionId ? (
                      <div style={{ display: "grid", gap: "0.35rem" }}>
                        <div>
                          Reserve {formatInr(item.reservePrice)} · High{" "}
                          <strong>{formatInr(item.currentHighestBid)}</strong>
                        </div>
                        {canBid && (
                          <div className="inline-bid">
                            <input
                              placeholder={`Min ₹${minNextBid}`}
                              value={bidAmount[item.auctionId] ?? ""}
                              onChange={(e) =>
                                setBidAmount((prev) => ({
                                  ...prev,
                                  [item.auctionId!]: e.target.value,
                                }))
                              }
                            />
                            <button
                              type="button"
                              className="portal__btn portal__btn--primary"
                              onClick={() => void submitBid(item.auctionId!)}
                            >
                              Bid
                            </button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="muted">
                        {item.status === "SOLD" ? "Sold" : "Upcoming / In verification"}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5}>No seller devices match your filters yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
