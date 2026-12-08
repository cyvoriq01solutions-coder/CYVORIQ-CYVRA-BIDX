import { useEffect, useMemo, useRef, useState } from "react";
import type { AdminAuctionIntelligenceRow, AdminBidLadderItem } from "@cyvra/shared";
import { apiFetch, ApiClientError } from "@cyvra/staff-web";
import { exportSpreadsheet, formatDateTime, formatInr } from "../lib/format.js";

/** Live Auction Floor, Product Sale Price Intelligence (Highest/Lowest Bid & Sold Price), and Bid-Ladder Drawer. */
export function MarketplacePage() {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const [rows, setRows] = useState<AdminAuctionIntelligenceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [outcomeFilter, setOutcomeFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [gradeFilter, setGradeFilter] = useState("ALL");
  const [eraseOnly, setEraseOnly] = useState(false);

  const [ladder, setLadder] = useState<{
    auction: AdminAuctionIntelligenceRow;
    bids: AdminBidLadderItem[];
  } | null>(null);
  const [ladderLoading, setLadderLoading] = useState(false);

  async function refresh() {
    setLoading(true);
    try {
      setRows(await apiFetch<AdminAuctionIntelligenceRow[]>("/api/v1/admin/auctions/intelligence"));
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to load auction intelligence");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (outcomeFilter === "SETTLED") {
        if (r.settlementStatus !== "SETTLED") return false;
      } else if (outcomeFilter === "PENDING_SETTLEMENT") {
        if (r.outcome !== "SOLD" || r.settlementStatus !== "PENDING") return false;
      } else if (outcomeFilter !== "ALL" && r.outcome !== outcomeFilter) {
        return false;
      }
      if (categoryFilter !== "ALL" && r.category !== categoryFilter) return false;
      if (gradeFilter !== "ALL" && r.grade !== gradeFilter) return false;
      if (eraseOnly && !r.eraseCertified) return false;
      if (!term) return true;
      return [
        r.auctionId,
        r.manufacturer,
        r.model,
        r.serialNumber,
        r.sellerName,
        r.sellerEmail,
        r.winningBuyerName,
        r.winningBuyerEmail,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(term);
    });
  }, [rows, q, outcomeFilter, categoryFilter, gradeFilter, eraseOnly]);

  const summary = useMemo(() => {
    const soldPrices = rows
      .filter((r) => r.outcome === "SOLD" && r.soldPrice !== null)
      .map((r) => Number(r.soldPrice));
    const lowBids = rows.filter((r) => r.lowestBid !== null).map((r) => Number(r.lowestBid));
    const highBids = rows.filter((r) => r.highestBid !== null).map((r) => Number(r.highestBid));

    return {
      live: rows.filter((r) => r.outcome === "LIVE").length,
      sold: soldPrices.length,
      unsold: rows.filter((r) => r.outcome === "UNSOLD").length,
      highestSold: soldPrices.length > 0 ? Math.max(...soldPrices) : null,
      lowestSold: soldPrices.length > 0 ? Math.min(...soldPrices) : null,
      highestBid: highBids.length > 0 ? Math.max(...highBids) : null,
      lowestBid: lowBids.length > 0 ? Math.min(...lowBids) : null,
      totalBids: rows.reduce((s, r) => s + r.bidCount, 0),
    };
  }, [rows]);

  async function runAction(auctionId: string, action: "close" | "settle") {
    setMessage(null);
    setBusyId(auctionId);
    try {
      await apiFetch(`/api/v1/auctions/${auctionId}/${action}`, { method: "POST" });
      await refresh();
      if (ladder?.auction.auctionId === auctionId) {
        setLadder(await apiFetch(`/api/v1/admin/auctions/${auctionId}/bids`));
      }
      setMessage(
        action === "close"
          ? `Auction ${auctionId.slice(0, 8)} closed.`
          : `Auction ${auctionId.slice(0, 8)} settled cleanly.`,
      );
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : `Could not ${action} auction`);
    } finally {
      setBusyId(null);
    }
  }

  async function openLadder(auctionId: string) {
    setLadder(null);
    setLadderLoading(true);
    dialogRef.current?.showModal();
    try {
      setLadder(
        await apiFetch<{ auction: AdminAuctionIntelligenceRow; bids: AdminBidLadderItem[] }>(
          `/api/v1/admin/auctions/${auctionId}/bids`,
        ),
      );
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Could not load bid ladder");
      dialogRef.current?.close();
    } finally {
      setLadderLoading(false);
    }
  }

  function closeLadder() {
    dialogRef.current?.close();
    setLadder(null);
  }

  function handleExport(format: "xls" | "csv") {
    exportSpreadsheet(
      "cyvra-bidx-auction-price-intelligence",
      [
        "Auction ID",
        "Category",
        "Brand",
        "Model",
        "Serial Number",
        "Grade",
        "Erase Certified",
        "Seller",
        "Seller Email",
        "Outcome",
        "Reserve (INR)",
        "Lowest Bid (INR)",
        "Highest Bid (INR)",
        "Sold Price (INR)",
        "Spread vs Reserve",
        "Total Bids",
        "Winning / Leading Buyer",
        "Buyer Email",
        "Platform Fee (INR)",
        "Erase Add-On Fee (INR)",
        "Seller Payout (INR)",
        "Settlement",
        "Ends",
      ],
      filtered.map((r) => [
        r.auctionId,
        r.category,
        r.manufacturer,
        r.model,
        r.serialNumber ?? "",
        r.grade ?? "",
        r.eraseCertified ? "Yes" : "No",
        r.sellerName,
        r.sellerEmail,
        r.outcome,
        r.reservePrice,
        r.lowestBid ?? "",
        r.highestBid ?? "",
        r.soldPrice ?? "",
        r.spreadPct !== null ? `${r.spreadPct}%` : "",
        String(r.bidCount),
        r.winningBuyerName ?? "",
        r.winningBuyerEmail ?? "",
        r.platformFeeInr ?? "",
        r.addonFeeInr ?? "",
        r.sellerPayoutInr ?? "",
        r.settlementStatus,
        formatDateTime(r.endTime),
      ]),
      format,
    );
  }

  return (
    <div className="staff-page">
      <header className="staff-page__header">
        <div>
          <p className="staff-kicker">Auction Floor &amp; Price Intelligence</p>
          <h1>Marketplace auctions, sold prices &amp; bid ranges</h1>
          <p className="staff-lead">
            Track which products sold, exact sold prices, lowest vs. highest bids, bid ladders, and
            close or settle lots directly.
          </p>
        </div>
        <div className="staff-page__actions">
          <button type="button" className="staff-btn staff-btn--ghost" onClick={() => handleExport("xls")}>
            Export Excel (.xls)
          </button>
          <button type="button" className="staff-btn staff-btn--ghost" onClick={() => handleExport("csv")}>
            Export CSV
          </button>
          <button type="button" className="staff-btn" onClick={() => void refresh()} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </header>

      {message && <p className="staff-alert">{message}</p>}

      <section className="staff-metric-grid" aria-label="Auction intelligence summary">
        <article>
          <h2>Live / Sold / Unsold</h2>
          <p className="staff-metric">{summary.live}</p>
          <span className="staff-muted-sm">
            {summary.sold} sold · {summary.unsold} unsold · {summary.totalBids} total bids
          </span>
        </article>
        <article>
          <h2>Highest Sold Price</h2>
          <p className="staff-metric">{formatInr(summary.highestSold)}</p>
          <span className="staff-muted-sm">Top closed winning lot</span>
        </article>
        <article>
          <h2>Lowest Sold Price</h2>
          <p className="staff-metric">{formatInr(summary.lowestSold)}</p>
          <span className="staff-muted-sm">Lowest closed winning lot</span>
        </article>
        <article>
          <h2>Bid Range (Low – High)</h2>
          <p className="staff-metric">{formatInr(summary.highestBid)}</p>
          <span className="staff-muted-sm">Lowest bid placed: {formatInr(summary.lowestBid)}</span>
        </article>
      </section>

      <section className="staff-toolbar" aria-label="Filter auctions">
        <input
          type="search"
          placeholder="Search product, serial #, seller, buyer, auction ID…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select aria-label="Outcome filter" value={outcomeFilter} onChange={(e) => setOutcomeFilter(e.target.value)}>
          <option value="ALL">All outcomes</option>
          <option value="LIVE">Live now</option>
          <option value="SOLD">Sold (All)</option>
          <option value="PENDING_SETTLEMENT">Sold · Pending settlement</option>
          <option value="SETTLED">Settled</option>
          <option value="UNSOLD">Unsold</option>
        </select>
        <select aria-label="Category filter" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          <option value="ALL">All categories</option>
          {["LAPTOP", "DESKTOP", "MOBILE", "TABLET", "SERVER", "NETWORKING", "PERIPHERAL"].map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select aria-label="Grade filter" value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)}>
          <option value="ALL">All grades</option>
          {["A_PLUS", "A", "B", "C", "SCRAP"].map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
        <label className="staff-check-inline">
          <input type="checkbox" checked={eraseOnly} onChange={(e) => setEraseOnly(e.target.checked)} />
          <span>CYVRA Erase™ only</span>
        </label>
      </section>

      <div tabIndex={0} role="region" aria-label="Auction price intelligence table" className="staff-table-wrap">
        <table className="staff-table">
          <thead>
            <tr>
              <th>Product &amp; Serial</th>
              <th>Seller</th>
              <th>Outcome &amp; Ends</th>
              <th>Reserve</th>
              <th>Lowest Bid</th>
              <th>Highest / Sold</th>
              <th>Bids</th>
              <th>Winning / Leading Buyer</th>
              <th>Fees &amp; Payout</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.auctionId}>
                <td>
                  <strong>
                    {r.manufacturer} {r.model}
                  </strong>
                  <div className="staff-muted-sm">
                    {r.category}
                    {r.serialNumber ? ` · S/N ${r.serialNumber}` : ""}
                  </div>
                  <div className="staff-badge-row" style={{ marginTop: "0.2rem" }}>
                    {r.grade && <span className="staff-pill">{r.grade}</span>}
                    {r.eraseCertified && <span className="staff-pill staff-pill--ok">Erase™</span>}
                    {r.diagnosticVerified && <span className="staff-pill staff-pill--diag">Diag ✓</span>}
                  </div>
                </td>
                <td>
                  <div>{r.sellerName}</div>
                  <div className="staff-muted-sm">{r.sellerEmail}</div>
                </td>
                <td>
                  <span
                    className={`staff-pill${
                      r.outcome === "SOLD"
                        ? " staff-pill--ok"
                        : r.outcome === "LIVE"
                          ? " staff-pill--diag"
                          : " staff-pill--warn"
                    }`}
                  >
                    {r.outcome}
                  </span>
                  <div className="staff-muted-sm">{formatDateTime(r.endTime)}</div>
                </td>
                <td>{formatInr(r.reservePrice)}</td>
                <td>{formatInr(r.lowestBid)}</td>
                <td>
                  <strong>{formatInr(r.soldPrice ?? r.highestBid)}</strong>
                  {r.spreadPct !== null && (
                    <div className="staff-muted-sm">
                      {r.spreadPct >= 0 ? `+${r.spreadPct}%` : `${r.spreadPct}%`} vs reserve
                    </div>
                  )}
                </td>
                <td>
                  <button
                    type="button"
                    className="staff-btn staff-btn--ghost"
                    onClick={() => void openLadder(r.auctionId)}
                  >
                    {r.bidCount} bid{r.bidCount === 1 ? "" : "s"}
                  </button>
                </td>
                <td>
                  {r.winningBuyerName ? (
                    <>
                      <div>{r.winningBuyerName}</div>
                      <div className="staff-muted-sm">{r.winningBuyerEmail}</div>
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td>
                  <span
                    className={`staff-pill${r.settlementStatus === "SETTLED" ? " staff-pill--ok" : " staff-pill--hub"}`}
                  >
                    {r.settlementStatus}
                  </span>
                  {r.sellerPayoutInr && (
                    <div className="staff-muted-sm">
                      Payout {formatInr(r.sellerPayoutInr)} · Fee {formatInr(r.platformFeeInr)}
                      {r.addonFeeInr && Number(r.addonFeeInr) > 0
                        ? ` · Erase ${formatInr(r.addonFeeInr)}`
                        : ""}
                    </div>
                  )}
                </td>
                <td>
                  <div className="staff-page__actions">
                    {r.status === "PUBLISHED" && (
                      <button
                        type="button"
                        className="staff-btn staff-btn--ghost"
                        disabled={busyId === r.auctionId}
                        onClick={() => void runAction(r.auctionId, "close")}
                      >
                        Close
                      </button>
                    )}
                    {r.outcome === "SOLD" && r.settlementStatus === "PENDING" && (
                      <button
                        type="button"
                        className="staff-btn"
                        disabled={busyId === r.auctionId}
                        onClick={() => void runAction(r.auctionId, "settle")}
                      >
                        Settle
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={10}>No auctions match the current filters.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Micro Bid-Ladder Inspector Drawer */}
      <dialog
        ref={dialogRef}
        className="staff-drawer"
        onClick={(e) => {
          if (e.target === dialogRef.current) closeLadder();
        }}
      >
        <div className="staff-drawer__head">
          <div>
            <p className="staff-kicker">Auction Bid Ladder</p>
            <h2 style={{ margin: 0 }}>
              {ladder
                ? `${ladder.auction.manufacturer} ${ladder.auction.model}`
                : "Loading bid ladder…"}
            </h2>
            {ladder && (
              <p className="staff-muted-sm" style={{ margin: "0.2rem 0 0" }}>
                Reserve {formatInr(ladder.auction.reservePrice)} · Lowest{" "}
                {formatInr(ladder.auction.lowestBid)} · Highest{" "}
                {formatInr(ladder.auction.highestBid)} · {ladder.bids.length} total bids
              </p>
            )}
          </div>
          <button type="button" className="staff-btn staff-btn--ghost" onClick={closeLadder}>
            Close ✕
          </button>
        </div>

        {ladderLoading && <p className="staff-lead">Loading complete bid history…</p>}

        {ladder && (
          <div className="staff-page">
            <div className="staff-form">
              <div className="staff-kv-grid">
                <div>
                  <span className="staff-muted-sm">Seller</span>
                  <strong>
                    {ladder.auction.sellerName} ({ladder.auction.sellerEmail})
                  </strong>
                </div>
                <div>
                  <span className="staff-muted-sm">Outcome / Settlement</span>
                  <strong>
                    {ladder.auction.outcome} · {ladder.auction.settlementStatus}
                  </strong>
                </div>
                <div>
                  <span className="staff-muted-sm">Sold / Winning Price</span>
                  <strong>{formatInr(ladder.auction.soldPrice ?? ladder.auction.highestBid)}</strong>
                </div>
                <div>
                  <span className="staff-muted-sm">Platform + Erase Fees</span>
                  <strong>
                    {formatInr(ladder.auction.platformFeeInr)} + {formatInr(ladder.auction.addonFeeInr)}
                  </strong>
                </div>
                <div>
                  <span className="staff-muted-sm">Net Seller Payout</span>
                  <strong>{formatInr(ladder.auction.sellerPayoutInr)}</strong>
                </div>
              </div>
            </div>

            <div tabIndex={0} role="region" aria-label="Chronological bid ladder" className="staff-table-wrap">
              <table className="staff-table">
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Bid Amount</th>
                    <th>Jump</th>
                    <th>Bidder</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {ladder.bids.map((b) => (
                    <tr key={b.id}>
                      <td>#{b.rank}</td>
                      <td>
                        <strong>{formatInr(b.amount)}</strong>
                      </td>
                      <td>{b.incrementFromPrev ? `+${formatInr(b.incrementFromPrev)}` : "Opening"}</td>
                      <td>
                        <div>{b.bidderName}</div>
                        <div className="staff-muted-sm">{b.bidderEmail}</div>
                      </td>
                      <td>{b.bidderRole}</td>
                      <td>
                        {b.isWinning ? (
                          <span className="staff-pill staff-pill--ok">WINNING BID</span>
                        ) : b.isLeading ? (
                          <span className="staff-pill staff-pill--diag">LEADING</span>
                        ) : (
                          <span className="staff-muted-sm">Outbid</span>
                        )}
                      </td>
                      <td>{formatDateTime(b.createdAt)}</td>
                    </tr>
                  ))}
                  {ladder.bids.length === 0 && (
                    <tr>
                      <td colSpan={7}>No bids placed on this auction yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
