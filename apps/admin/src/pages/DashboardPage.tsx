import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { AdminAnalyticsData, AdminRangeKey } from "@cyvra/shared";
import { apiFetch, PORTAL_URLS } from "@cyvra/staff-web";
import { useAuth } from "../auth.js";
import { formatInr } from "../lib/format.js";

const RANGES: Array<{ key: AdminRangeKey; label: string }> = [
  { key: "7d", label: "7D" },
  { key: "30d", label: "30D" },
  { key: "90d", label: "90D" },
  { key: "all", label: "All time" },
];

type LeaderboardTab = "ALL" | "HIGHEST_SOLD" | "LOWEST_SOLD" | "MOST_BIDS" | "LIVE" | "UNSOLD";

/** Executive Operations & Analytics Command Center with SLA strip, charts, and bid/sales leaderboard. */
export function DashboardPage() {
  const { user } = useAuth();
  const [range, setRange] = useState<AdminRangeKey>("all");
  const [tab, setTab] = useState<LeaderboardTab>("ALL");
  const [data, setData] = useState<AdminAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const kind = user?.adminKind ?? "TECH";

  async function load(selectedRange: AdminRangeKey) {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<AdminAnalyticsData>(
        `/api/v1/admin/analytics?range=${selectedRange}`,
      );
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load executive analytics");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load(range);
  }, [range]);

  const leaderboardRows = useMemo(() => {
    if (!data) return [];
    const list = [...data.leaderboard];
    if (tab === "HIGHEST_SOLD") {
      return list
        .filter((r) => r.outcome === "SOLD" && r.soldPrice !== null)
        .sort((a, b) => Number(b.soldPrice) - Number(a.soldPrice));
    }
    if (tab === "LOWEST_SOLD") {
      return list
        .filter((r) => r.outcome === "SOLD" && r.soldPrice !== null)
        .sort((a, b) => Number(a.soldPrice) - Number(b.soldPrice));
    }
    if (tab === "MOST_BIDS") {
      return list.sort((a, b) => b.bidCount - a.bidCount);
    }
    if (tab === "LIVE") {
      return list.filter((r) => r.outcome === "LIVE");
    }
    if (tab === "UNSOLD") {
      return list.filter((r) => r.outcome === "UNSOLD");
    }
    return list;
  }, [data, tab]);

  const maxCategoryGmv = useMemo(() => {
    if (!data || data.categories.length === 0) return 1;
    return Math.max(
      1,
      ...data.categories.map((c) => Math.max(Number(c.gmvInr), c.listedCount * 1000)),
    );
  }, [data]);

  const funnelSteps = useMemo(() => {
    if (!data) return [];
    const f = data.funnel;
    const base = Math.max(1, f.registeredSellers, f.devicesListed);
    return [
      { label: "Registered Sellers", count: f.registeredSellers, pct: Math.min(100, (f.registeredSellers / base) * 100) },
      { label: "KYC / Org Approved", count: f.verifiedSellers, pct: Math.min(100, (f.verifiedSellers / base) * 100) },
      { label: "Devices Listed (Single + CSV)", count: f.devicesListed, pct: Math.min(100, (f.devicesListed / base) * 100) },
      { label: "Authorized for Auction", count: f.devicesAuthorized, pct: Math.min(100, (f.devicesAuthorized / base) * 100) },
      { label: "Published Lots", count: f.auctionsPublished, pct: Math.min(100, (f.auctionsPublished / base) * 100) },
      { label: "Sold & Won Lots", count: f.auctionsSold, pct: Math.min(100, (f.auctionsSold / base) * 100) },
    ];
  }, [data]);

  return (
    <div className="staff-page">
      <header className="staff-page__header">
        <div>
          <p className="staff-kicker">{kind === "SUPER" ? "Super Admin Command Center" : "Tech Admin Command Center"}</p>
          <h1>
            {kind === "SUPER"
              ? "Executive operations & analytics desk"
              : "Operations, verification & bid monitor"}
          </h1>
          <p className="staff-lead">
            Signed in as <strong>{user?.email}</strong>. Real-time oversight of sellers, buyers,
            verification SLAs, product sales prices, and highest/lowest bids.
          </p>
        </div>
        <div className="staff-page__actions">
          <div className="staff-segmented" role="group" aria-label="Analytics time range">
            {RANGES.map((r) => (
              <button
                key={r.key}
                type="button"
                className={`staff-segmented__btn${range === r.key ? " is-active" : ""}`}
                onClick={() => setRange(r.key)}
              >
                {r.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="staff-btn staff-btn--ghost"
            disabled={loading}
            onClick={() => void load(range)}
          >
            {loading ? "Loading…" : "Refresh"}
          </button>
        </div>
      </header>

      {error && <p className="staff-alert">{error}</p>}

      {data && (
        <>
          {/* Row 1: Urgent SLA Action Strip */}
          <section className="staff-sla-strip" aria-label="Items needing attention">
            <span className="staff-sla-strip__label">Needs attention now:</span>
            <Link
              to="/desk/kyc"
              className={`staff-sla-pill${data.sla.kycPending > 0 ? " is-urgent" : " is-clear"}`}
            >
              {data.sla.kycPending} Seller KYC
            </Link>
            <Link
              to="/desk/compliance"
              className={`staff-sla-pill${data.sla.compliancePending > 0 ? " is-urgent" : " is-clear"}`}
            >
              {data.sla.compliancePending} Corporate Compliance
            </Link>
            <Link
              to="/desk/verification"
              className={`staff-sla-pill${data.sla.devicesAwaiting > 0 ? " is-urgent" : " is-clear"}`}
            >
              {data.sla.devicesAwaiting} Devices to Verify
            </Link>
            <Link
              to="/desk/verification"
              className={`staff-sla-pill${data.sla.hubWipesPending > 0 ? " is-warn" : " is-clear"}`}
            >
              {data.sla.hubWipesPending} Hub Wipes Due
            </Link>
            <Link
              to="/desk/marketplace"
              className={`staff-sla-pill${data.sla.settlementsPending > 0 ? " is-warn" : " is-clear"}`}
            >
              {data.sla.settlementsPending} Settlements Pending
            </Link>
            {kind === "SUPER" && (
              <>
                <Link
                  to="/desk/wallets"
                  className={`staff-sla-pill${data.sla.walletsFrozen > 0 ? " is-warn" : " is-clear"}`}
                >
                  {data.sla.walletsFrozen} Frozen Wallets
                </Link>
                <Link
                  to="/desk/staff"
                  className={`staff-sla-pill${data.sla.allowlistPending > 0 ? " is-warn" : " is-clear"}`}
                >
                  {data.sla.allowlistPending} Staff Seats Waiting
                </Link>
              </>
            )}
          </section>

          {/* Row 2: Macro Executive KPI Grid */}
          <section className="staff-metric-grid" aria-label="Executive metrics">
            {data.financialsVisible && (
              <article>
                <h2>Total Sold GMV</h2>
                <p className="staff-metric">{formatInr(data.kpis.totalGmvInr)}</p>
                <p className="staff-muted-sm">
                  {data.kpis.soldCount} sold · {data.kpis.sellThroughPct}% sell-through ·{" "}
                  {data.kpis.avgRecoveryPct !== null
                    ? `${data.kpis.avgRecoveryPct}% vs reserve`
                    : "Awaiting sales"}
                </p>
                <Link to="/desk/marketplace">Inspect sales →</Link>
              </article>
            )}

            <article>
              <h2>Highest Sold Price</h2>
              <p className="staff-metric">
                {data.kpis.highestSold ? formatInr(data.kpis.highestSold.soldPriceInr) : "—"}
              </p>
              <p className="staff-muted-sm">
                {data.kpis.highestSold
                  ? `${data.kpis.highestSold.title} (${data.kpis.highestSold.category}${data.kpis.highestSold.grade ? ` · ${data.kpis.highestSold.grade}` : ""})`
                  : "No closed winning sales yet"}
              </p>
              <Link to="/desk/marketplace">View auction floor →</Link>
            </article>

            <article>
              <h2>Lowest Sold Price</h2>
              <p className="staff-metric">
                {data.kpis.lowestSold ? formatInr(data.kpis.lowestSold.soldPriceInr) : "—"}
              </p>
              <p className="staff-muted-sm">
                {data.kpis.lowestSold
                  ? `${data.kpis.lowestSold.title} (${data.kpis.lowestSold.category}${data.kpis.lowestSold.grade ? ` · ${data.kpis.lowestSold.grade}` : ""})`
                  : "No closed winning sales yet"}
              </p>
              <span className="staff-muted-sm">
                Avg sale: {formatInr(data.kpis.avgSalePriceInr)}
              </span>
            </article>

            <article>
              <h2>Bid Price Range (Low – High)</h2>
              <p className="staff-metric">
                {data.kpis.highestBidInr ? formatInr(data.kpis.highestBidInr) : "—"}
              </p>
              <p className="staff-muted-sm">
                Lowest bid: <strong>{formatInr(data.kpis.lowestBidInr)}</strong> ·{" "}
                {data.kpis.totalBidsPlaced} total bids ({data.kpis.avgBidsPerLot}/lot)
              </p>
              <Link to="/desk/marketplace">Inspect bid ladders →</Link>
            </article>

            {data.financialsVisible && (
              <article>
                <h2>CYVORIQ Revenue</h2>
                <p className="staff-metric">{formatInr(data.kpis.totalRevenueInr)}</p>
                <p className="staff-muted-sm">
                  Commission {formatInr(data.kpis.platformFeeInr)} + Erase{" "}
                  {formatInr(data.kpis.addonRevenueInr)} ({data.kpis.eraseAttachmentPct}% attach)
                </p>
                <Link to="/desk/pricing">Edit pricing &amp; Erase fees →</Link>
              </article>
            )}

            <article>
              <h2>Registered Sellers</h2>
              <p className="staff-metric">{data.kpis.sellersTotal}</p>
              <p className="staff-muted-sm">
                {data.kpis.sellersIndividual} Individual · {data.kpis.sellersCorporate} Corporate ·{" "}
                {data.kpis.sellersApproved} Approved
              </p>
              <Link to="/desk/sellers">Open sellers directory →</Link>
            </article>

            <article>
              <h2>Registered Buyers</h2>
              <p className="staff-metric">{data.kpis.buyersTotal}</p>
              <p className="staff-muted-sm">
                {data.kpis.buyersFunded} funded wallets · {data.kpis.buyersActiveBidders} active
                bidders
              </p>
              <Link to="/desk/buyers">Open buyers directory →</Link>
            </article>

            {data.financialsVisible ? (
              <article>
                <h2>Escrow Wallet Liquidity</h2>
                <p className="staff-metric">{formatInr(data.kpis.walletAvailableTotalInr)}</p>
                <p className="staff-muted-sm">
                  Held on bids: <strong>{formatInr(data.kpis.walletHeldTotalInr)}</strong> · Seller
                  payouts: {formatInr(data.kpis.sellerPayoutsInr)}
                </p>
                <div>
                  <Link to="/desk/wallets">Wallets</Link> ·{" "}
                  <a href={PORTAL_URLS.accounts}>Accounts portal ↗</a>
                </div>
              </article>
            ) : (
              <article>
                <h2>Inventory &amp; Live Floor</h2>
                <p className="staff-metric">{data.kpis.devicesTotal}</p>
                <p className="staff-muted-sm">
                  {data.kpis.devicesAuthorized} authorized · {data.kpis.liveAuctions} live ·{" "}
                  {data.kpis.soldCount} sold
                </p>
                <Link to="/desk/verification">Open verification workbench →</Link>
              </article>
            )}
          </section>

          {/* Row 3: Visual Analytics Panels */}
          <section className="staff-split" aria-label="Visual analytics">
            <div className="staff-panel-card">
              <div className="staff-page__header">
                <div>
                  <p className="staff-kicker">Category Performance</p>
                  <h2 style={{ margin: 0 }}>Sales &amp; price realization by category</h2>
                </div>
              </div>
              {data.categories.length === 0 ? (
                <p className="staff-muted-sm">
                  No devices listed in this time range yet. Category bars will populate as sellers
                  add inventory and auctions close.
                </p>
              ) : (
                <div className="staff-bar-list">
                  {data.categories.map((cat) => {
                    const gmvVal = Number(cat.gmvInr);
                    const pct = Math.max(
                      6,
                      Math.round(
                        (Math.max(gmvVal, cat.listedCount * 1000) / maxCategoryGmv) * 100,
                      ),
                    );
                    return (
                      <div key={cat.category} className="staff-bar-row">
                        <div className="staff-bar-row__head">
                          <strong>{cat.category}</strong>
                          <span className="staff-muted-sm">
                            {cat.soldCount}/{cat.listedCount} sold ·{" "}
                            {data.financialsVisible
                              ? `GMV ${formatInr(cat.gmvInr)}`
                              : `Avg ${formatInr(cat.avgSoldInr)}`}
                          </span>
                        </div>
                        <div className="staff-bar-track" aria-hidden="true">
                          <div className="staff-bar-fill" style={{ width: `${pct}%` }} />
                        </div>
                        <div className="staff-bar-row__foot">
                          <span>Min sold: {formatInr(cat.minSoldInr)}</span>
                          <span>Avg: {formatInr(cat.avgSoldInr)}</span>
                          <span>Max sold: {formatInr(cat.maxSoldInr)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="staff-panel-card">
              <p className="staff-kicker">Marketplace Health</p>
              <h2 style={{ margin: "0 0 0.75rem" }}>Conversion funnel &amp; CYVRA ERASE impact</h2>
              <div className="staff-bar-list">
                {funnelSteps.map((step) => (
                  <div key={step.label} className="staff-bar-row">
                    <div className="staff-bar-row__head">
                      <span>{step.label}</span>
                      <strong>{step.count}</strong>
                    </div>
                    <div className="staff-bar-track" aria-hidden="true">
                      <div
                        className="staff-bar-fill staff-bar-fill--accent"
                        style={{ width: `${Math.max(step.count > 0 ? 6 : 0, Math.round(step.pct))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="staff-erase-summary">
                <strong>CYVRA ERASE™ Sanitization Lift</strong>
                <div className="staff-badge-row">
                  <span className="staff-pill staff-pill--ok">
                    Sanitized avg: {formatInr(data.eraseImpact.certifiedAvgSoldInr)} (
                    {data.eraseImpact.certifiedSoldCount} sold)
                  </span>
                  <span className="staff-pill">
                    Non-sanitized avg: {formatInr(data.eraseImpact.nonCertifiedAvgSoldInr)} (
                    {data.eraseImpact.nonCertifiedSoldCount} sold)
                  </span>
                  {data.eraseImpact.liftPct !== null && (
                    <span className="staff-pill staff-pill--diag">
                      Lift: {data.eraseImpact.liftPct >= 0 ? "+" : ""}
                      {data.eraseImpact.liftPct}%
                    </span>
                  )}
                </div>
                <span className="staff-muted-sm">
                  Add-on split: {data.eraseImpact.selfRunOrders} Self-Run tokens ·{" "}
                  {data.eraseImpact.hubOrders} Managed Hub wipes
                </span>
              </div>
            </div>
          </section>

          {/* Row 4: Product Sales & Bid Price Leaderboard */}
          <section className="staff-panel-card" aria-label="Product sales and bid price leaderboard">
            <div className="staff-page__header">
              <div>
                <p className="staff-kicker">Product-Level Price Intelligence</p>
                <h2 style={{ margin: 0 }}>Sales &amp; bid range leaderboard</h2>
              </div>
              <div className="staff-segmented" role="group" aria-label="Filter leaderboard">
                {(
                  [
                    ["ALL", "All"],
                    ["HIGHEST_SOLD", "Highest sold"],
                    ["LOWEST_SOLD", "Lowest sold"],
                    ["MOST_BIDS", "Most bids"],
                    ["LIVE", "Live now"],
                    ["UNSOLD", "Unsold"],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    className={`staff-segmented__btn${tab === k ? " is-active" : ""}`}
                    onClick={() => setTab(k)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div
              tabIndex={0}
              role="region"
              aria-label="Product sales leaderboard table"
              className="staff-table-wrap"
            >
              <table className="staff-table">
                <thead>
                  <tr>
                    <th>Product &amp; Serial</th>
                    <th>Category / Grade</th>
                    <th>Seller</th>
                    <th>Outcome</th>
                    <th>Reserve</th>
                    <th>Lowest Bid</th>
                    <th>Highest / Sold</th>
                    <th>Spread</th>
                    <th>Bids</th>
                    <th>Winning / Leading Buyer</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboardRows.slice(0, 25).map((r) => (
                    <tr key={r.auctionId}>
                      <td>
                        <strong>
                          {r.manufacturer} {r.model}
                        </strong>
                        <div className="staff-muted-sm">{r.serialNumber || r.auctionId.slice(0, 8)}</div>
                      </td>
                      <td>
                        <div>{r.category}</div>
                        <div className="staff-badge-row">
                          {r.grade && <span className="staff-pill">{r.grade}</span>}
                          {r.eraseCertified && (
                            <span className="staff-pill staff-pill--ok">Erase™</span>
                          )}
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
                      </td>
                      <td>{formatInr(r.reservePrice)}</td>
                      <td>{formatInr(r.lowestBid)}</td>
                      <td>
                        <strong>{formatInr(r.soldPrice ?? r.highestBid)}</strong>
                      </td>
                      <td>
                        {r.spreadPct !== null ? (
                          <span
                            className={`staff-pill${r.spreadPct >= 0 ? " staff-pill--ok" : " staff-pill--warn"}`}
                          >
                            {r.spreadPct >= 0 ? "+" : ""}
                            {r.spreadPct}%
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>{r.bidCount}</td>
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
                    </tr>
                  ))}
                  {leaderboardRows.length === 0 && (
                    <tr>
                      <td colSpan={10}>No matching auctions or product sales in this view yet.</td>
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
