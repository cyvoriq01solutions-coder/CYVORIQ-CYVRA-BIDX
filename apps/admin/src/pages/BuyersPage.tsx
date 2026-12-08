import { useEffect, useMemo, useRef, useState } from "react";
import type { AdminBuyerDetail, AdminBuyerRow } from "@cyvra/shared";
import { apiFetch, ApiClientError, PORTAL_URLS } from "@cyvra/staff-web";
import { useAuth } from "../auth.js";
import { exportSpreadsheet, formatDateTime, formatInr, formatShortDate } from "../lib/format.js";

type DrawerTab = "PROFILE" | "BIDS" | "WON";

/** Master Row-and-Column Buyers & Bidders Directory with 360-degree Inspector Drawer. */
export function BuyersPage() {
  const { user } = useAuth();
  const isSuper = user?.adminKind === "SUPER";
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const [rows, setRows] = useState<AdminBuyerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [walletFilter, setWalletFilter] = useState("ALL");
  const [activityFilter, setActivityFilter] = useState("ALL");
  const [otpFilter, setOtpFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("NEWEST");

  const [detail, setDetail] = useState<AdminBuyerDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("PROFILE");
  const [busyAction, setBusyAction] = useState(false);

  async function refresh() {
    setLoading(true);
    try {
      setRows(await apiFetch<AdminBuyerRow[]>("/api/v1/admin/buyers"));
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to load buyers directory");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    const out = rows.filter((r) => {
      if (walletFilter === "FUNDED" && Number(r.walletBalanceInr) <= 0) return false;
      if (walletFilter === "HELD" && Number(r.walletHeldInr) <= 0) return false;
      if (walletFilter === "ZERO" && Number(r.walletBalanceInr) > 0) return false;
      if (walletFilter === "FROZEN" && r.walletStatus !== "FROZEN") return false;
      if (activityFilter === "WON" && r.lotsWon === 0) return false;
      if (activityFilter === "ACTIVE" && r.totalBids === 0) return false;
      if (activityFilter === "NONE" && r.totalBids > 0) return false;
      if (otpFilter === "VERIFIED" && !r.otpVerified) return false;
      if (otpFilter === "UNVERIFIED" && r.otpVerified) return false;
      if (statusFilter !== "ALL" && r.accountStatus !== statusFilter) return false;
      if (!term) return true;
      return [r.displayName, r.businessName, r.email, r.phone, r.gstNumber, r.city, r.state]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(term);
    });

    return [...out].sort((a, b) => {
      if (sortBy === "SPEND") return Number(b.totalSpendInr) - Number(a.totalSpendInr);
      if (sortBy === "WALLET") return Number(b.walletBalanceInr) - Number(a.walletBalanceInr);
      if (sortBy === "BIDS") return b.totalBids - a.totalBids;
      if (sortBy === "WON") return b.lotsWon - a.lotsWon;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [rows, q, walletFilter, activityFilter, otpFilter, statusFilter, sortBy]);

  const stats = useMemo(() => {
    return {
      total: rows.length,
      funded: rows.filter((r) => Number(r.walletBalanceInr) > 0).length,
      activeBidders: rows.filter((r) => r.totalBids > 0).length,
      lotsWon: rows.reduce((s, r) => s + r.lotsWon, 0),
      heldTotal: rows.reduce((s, r) => s + Number(r.walletHeldInr), 0),
      spendTotal: rows.reduce((s, r) => s + Number(r.totalSpendInr), 0),
    };
  }, [rows]);

  async function openDrawer(userId: string) {
    setDetailLoading(true);
    setDrawerTab("PROFILE");
    setDetail(null);
    dialogRef.current?.showModal();
    try {
      setDetail(await apiFetch<AdminBuyerDetail>(`/api/v1/admin/buyers/${userId}`));
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Could not load buyer profile");
      dialogRef.current?.close();
    } finally {
      setDetailLoading(false);
    }
  }

  function closeDrawer() {
    dialogRef.current?.close();
    setDetail(null);
  }

  async function toggleAccountStatus(row: AdminBuyerRow) {
    const nextStatus = row.accountStatus === "SUSPENDED" ? "ACTIVE" : "SUSPENDED";
    setBusyAction(true);
    setMessage(null);
    try {
      await apiFetch(`/api/v1/admin/users/${row.userId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      await refresh();
      if (detail?.summary.userId === row.userId) {
        setDetail(await apiFetch<AdminBuyerDetail>(`/api/v1/admin/buyers/${row.userId}`));
      }
      setMessage(`Account for ${row.email} set to ${nextStatus}.`);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Status update failed");
    } finally {
      setBusyAction(false);
    }
  }

  function handleExport(format: "xls" | "csv") {
    exportSpreadsheet(
      "cyvra-bidx-buyers-directory",
      [
        "Buyer Name",
        "Business Name",
        "Role",
        "Email",
        "Phone",
        "GSTIN",
        "City",
        "State",
        "OTP Verified",
        "Available Wallet (INR)",
        "Held on Bids (INR)",
        "Total Balance (INR)",
        "Wallet Status",
        "Total Bids",
        "Lowest Bid (INR)",
        "Highest Bid (INR)",
        "Lots Won",
        "Total Spend (INR)",
        "Account Status",
        "Joined",
      ],
      filtered.map((r) => [
        r.displayName,
        r.businessName ?? "",
        r.role,
        r.email,
        r.phone ?? "",
        r.gstNumber ?? "",
        r.city ?? "",
        r.state ?? "",
        r.otpVerified ? "Yes" : "No",
        r.walletAvailableInr,
        r.walletHeldInr,
        r.walletBalanceInr,
        r.walletStatus ?? "",
        String(r.totalBids),
        r.lowestBidInr ?? "",
        r.highestBidInr ?? "",
        String(r.lotsWon),
        r.totalSpendInr,
        r.accountStatus,
        formatShortDate(r.createdAt),
      ]),
      format,
    );
  }

  return (
    <div className="staff-page">
      <header className="staff-page__header">
        <div>
          <p className="staff-kicker">Master Directory</p>
          <h1>All buyers &amp; bidders</h1>
          <p className="staff-lead">
            Row-and-column register of every registered buyer and active bidder, with wallet
            readiness, escrow bid holds, lowest/highest bids placed, and won purchases.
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

      <section className="staff-metric-grid" aria-label="Buyer directory summary">
        <article>
          <h2>Total Buyers / Bidders</h2>
          <p className="staff-metric">{stats.total}</p>
          <span className="staff-muted-sm">{stats.activeBidders} have placed bids</span>
        </article>
        <article>
          <h2>Funded Wallets</h2>
          <p className="staff-metric">{stats.funded}</p>
          <span className="staff-muted-sm">Balance greater than ₹0</span>
        </article>
        <article>
          <h2>Active Escrow Holds</h2>
          <p className="staff-metric">{formatInr(stats.heldTotal)}</p>
          <span className="staff-muted-sm">Locked on live leading bids</span>
        </article>
        <article>
          <h2>Lots Won &amp; Spend</h2>
          <p className="staff-metric">{stats.lotsWon}</p>
          <span className="staff-muted-sm">Total spend: {formatInr(stats.spendTotal)}</span>
        </article>
      </section>

      <section className="staff-toolbar" aria-label="Filter buyers">
        <input
          type="search"
          placeholder="Search buyer name, company, email, phone, GSTIN, city…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select aria-label="Wallet state" value={walletFilter} onChange={(e) => setWalletFilter(e.target.value)}>
          <option value="ALL">All wallets</option>
          <option value="FUNDED">Funded (&gt; ₹0)</option>
          <option value="HELD">Has active bid hold</option>
          <option value="ZERO">Zero balance</option>
          <option value="FROZEN">Frozen wallet</option>
        </select>
        <select aria-label="Bidding activity" value={activityFilter} onChange={(e) => setActivityFilter(e.target.value)}>
          <option value="ALL">All activity</option>
          <option value="WON">Won ≥ 1 lot</option>
          <option value="ACTIVE">Active bidder</option>
          <option value="NONE">No bids yet</option>
        </select>
        <select aria-label="OTP status" value={otpFilter} onChange={(e) => setOtpFilter(e.target.value)}>
          <option value="ALL">All OTP states</option>
          <option value="VERIFIED">OTP Verified</option>
          <option value="UNVERIFIED">OTP Unverified</option>
        </select>
        <select aria-label="Account status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="ALL">All account states</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
        <select aria-label="Sort buyers" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          <option value="NEWEST">Sort: Newest joined</option>
          <option value="SPEND">Sort: Highest spend</option>
          <option value="WALLET">Sort: Highest wallet balance</option>
          <option value="BIDS">Sort: Most bids placed</option>
          <option value="WON">Sort: Most lots won</option>
        </select>
      </section>

      <div tabIndex={0} role="region" aria-label="Buyers master table" className="staff-table-wrap">
        <table className="staff-table">
          <thead>
            <tr>
              <th>Buyer / Business</th>
              <th>GSTIN &amp; Location</th>
              <th>Available Wallet</th>
              <th>Held on Bids</th>
              <th>Bids Placed</th>
              <th>Bid Range (Low – High)</th>
              <th>Won Lots &amp; Spend</th>
              <th>Account</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.userId}>
                <td>
                  <strong>{r.displayName}</strong>
                  {r.businessName && r.businessName !== r.displayName && (
                    <div className="staff-muted-sm">{r.businessName}</div>
                  )}
                  <div className="staff-badge-row" style={{ marginTop: "0.2rem" }}>
                    <span className="staff-pill staff-pill--diag">{r.role}</span>
                    {r.otpVerified && <span className="staff-pill staff-pill--ok">OTP ✓</span>}
                  </div>
                  <div className="staff-muted-sm">{r.email}</div>
                  {r.phone && <div className="staff-muted-sm">{r.phone}</div>}
                </td>
                <td>
                  <div>GST: {r.gstNumber ?? "—"}</div>
                  <div className="staff-muted-sm">
                    {[r.city, r.state].filter(Boolean).join(", ") || "—"}
                  </div>
                  <div className="staff-muted-sm">Joined {formatShortDate(r.createdAt)}</div>
                </td>
                <td>
                  <strong>{formatInr(r.walletAvailableInr)}</strong>
                  <div className="staff-muted-sm">Total: {formatInr(r.walletBalanceInr)}</div>
                </td>
                <td>
                  <div>{formatInr(r.walletHeldInr)}</div>
                  {r.walletStatus && (
                    <span
                      className={`staff-pill${r.walletStatus === "FROZEN" ? " staff-pill--warn" : " staff-pill--ok"}`}
                    >
                      {r.walletStatus}
                    </span>
                  )}
                </td>
                <td>{r.totalBids}</td>
                <td>
                  {r.totalBids > 0
                    ? `${formatInr(r.lowestBidInr)} – ${formatInr(r.highestBidInr)}`
                    : "—"}
                </td>
                <td>
                  <strong>{r.lotsWon} won</strong>
                  <div className="staff-muted-sm">{formatInr(r.totalSpendInr)}</div>
                </td>
                <td>
                  <span className={`staff-pill${r.accountStatus === "ACTIVE" ? " staff-pill--ok" : " staff-pill--warn"}`}>
                    {r.accountStatus}
                  </span>
                </td>
                <td>
                  <button type="button" className="staff-btn" onClick={() => void openDrawer(r.userId)}>
                    Inspect 360°
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={9}>No buyers match the current filter criteria.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Micro 360-degree Buyer Drill-Down Modal */}
      <dialog
        ref={dialogRef}
        className="staff-drawer"
        onClick={(e) => {
          if (e.target === dialogRef.current) closeDrawer();
        }}
      >
        <div className="staff-drawer__head">
          <div>
            <p className="staff-kicker">Buyer 360° Inspector</p>
            <h2 style={{ margin: 0 }}>{detail?.summary.displayName ?? "Loading buyer…"}</h2>
            {detail && (
              <p className="staff-muted-sm" style={{ margin: "0.2rem 0 0" }}>
                {detail.summary.role} · {detail.summary.email}
                {detail.summary.phone ? ` · ${detail.summary.phone}` : ""}
              </p>
            )}
          </div>
          <button type="button" className="staff-btn staff-btn--ghost" onClick={closeDrawer}>
            Close ✕
          </button>
        </div>

        {detailLoading && <p className="staff-lead">Loading buyer bid &amp; wallet history…</p>}

        {detail && (
          <div className="staff-page">
            <div className="staff-page__actions">
              <div className="staff-segmented" role="tablist">
                {(
                  [
                    ["PROFILE", "Profile & Wallet"],
                    ["BIDS", `Bids (${detail.bids.length})`],
                    ["WON", `Won Lots (${detail.wonAuctions.length})`],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={drawerTab === k}
                    className={`staff-segmented__btn${drawerTab === k ? " is-active" : ""}`}
                    onClick={() => setDrawerTab(k)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="staff-page__actions">
                {isSuper && (
                  <button
                    type="button"
                    className={`staff-btn${detail.summary.accountStatus === "ACTIVE" ? " staff-btn--danger" : ""}`}
                    disabled={busyAction}
                    onClick={() => void toggleAccountStatus(detail.summary)}
                  >
                    {detail.summary.accountStatus === "ACTIVE" ? "Suspend account" : "Reactivate account"}
                  </button>
                )}
                <a className="staff-btn staff-btn--ghost" href={`${PORTAL_URLS.accounts}/desk/wallets`}>
                  Manage wallet ↗
                </a>
              </div>
            </div>

            {drawerTab === "PROFILE" && (
              <div className="staff-page">
                <div className="staff-form">
                  <div className="staff-kv-grid">
                    <div>
                      <span className="staff-muted-sm">Business / GSTIN</span>
                      <strong>
                        {detail.summary.businessName ?? "—"} · {detail.summary.gstNumber ?? "No GSTIN"}
                      </strong>
                    </div>
                    <div>
                      <span className="staff-muted-sm">Shipping Address</span>
                      <strong>
                        {[detail.addressLine, detail.summary.city, detail.summary.state, detail.postalCode]
                          .filter(Boolean)
                          .join(", ") || "—"}
                      </strong>
                    </div>
                    <div>
                      <span className="staff-muted-sm">Available Wallet</span>
                      <strong>{formatInr(detail.summary.walletAvailableInr)}</strong>
                    </div>
                    <div>
                      <span className="staff-muted-sm">Held on Active Bids</span>
                      <strong>{formatInr(detail.summary.walletHeldInr)}</strong>
                    </div>
                    <div>
                      <span className="staff-muted-sm">Bid Range (Low – High)</span>
                      <strong>
                        {detail.summary.totalBids > 0
                          ? `${formatInr(detail.summary.lowestBidInr)} – ${formatInr(detail.summary.highestBidInr)}`
                          : "No bids yet"}
                      </strong>
                    </div>
                    <div>
                      <span className="staff-muted-sm">Total Spend</span>
                      <strong>
                        {formatInr(detail.summary.totalSpendInr)} ({detail.summary.lotsWon} won)
                      </strong>
                    </div>
                  </div>
                </div>

                <div tabIndex={0} role="region" aria-label="Recent wallet transactions" className="staff-table-wrap">
                  <table className="staff-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Type</th>
                        <th>Amount</th>
                        <th>Balance After</th>
                        <th>Reason</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.recentTransactions.map((tx) => (
                        <tr key={tx.id}>
                          <td>{formatDateTime(tx.createdAt)}</td>
                          <td>{tx.type}</td>
                          <td>{formatInr(tx.amount)}</td>
                          <td>{formatInr(tx.balanceAfter)}</td>
                          <td>{tx.reason}</td>
                        </tr>
                      ))}
                      {detail.recentTransactions.length === 0 && (
                        <tr>
                          <td colSpan={5}>No wallet transactions recorded yet.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {drawerTab === "BIDS" && (
              <div tabIndex={0} role="region" aria-label="Buyer bid history" className="staff-table-wrap">
                <table className="staff-table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Product &amp; Serial</th>
                      <th>Seller</th>
                      <th>Reserve</th>
                      <th>Buyer Bid</th>
                      <th>Highest Bid</th>
                      <th>Outcome</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.bids.map((b) => (
                      <tr key={b.bidId}>
                        <td>{formatDateTime(b.createdAt)}</td>
                        <td>
                          <strong>{b.deviceTitle}</strong>
                          <div className="staff-muted-sm">{b.serialNumber ?? "—"}</div>
                        </td>
                        <td>{b.sellerName}</td>
                        <td>{formatInr(b.reservePrice)}</td>
                        <td>
                          <strong>{formatInr(b.amount)}</strong>
                        </td>
                        <td>{formatInr(b.highestBid)}</td>
                        <td>
                          <span
                            className={`staff-pill${
                              b.outcome === "WON"
                                ? " staff-pill--ok"
                                : b.outcome === "LEADING"
                                  ? " staff-pill--diag"
                                  : ""
                            }`}
                          >
                            {b.outcome}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {detail.bids.length === 0 && (
                      <tr>
                        <td colSpan={7}>This buyer has not placed any bids yet.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {drawerTab === "WON" && (
              <div tabIndex={0} role="region" aria-label="Buyer won lots" className="staff-table-wrap">
                <table className="staff-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Seller</th>
                      <th>Reserve</th>
                      <th>Winning Sold Price</th>
                      <th>Settlement</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.wonAuctions.map((a) => (
                      <tr key={a.auctionId}>
                        <td>
                          <strong>
                            {a.manufacturer} {a.model}
                          </strong>
                          <div className="staff-muted-sm">{a.serialNumber ?? a.category}</div>
                        </td>
                        <td>{a.sellerName}</td>
                        <td>{formatInr(a.reservePrice)}</td>
                        <td>
                          <strong>{formatInr(a.soldPrice)}</strong>
                        </td>
                        <td>
                          <span className={`staff-pill${a.settlementStatus === "SETTLED" ? " staff-pill--ok" : " staff-pill--hub"}`}>
                            {a.settlementStatus}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {detail.wonAuctions.length === 0 && (
                      <tr>
                        <td colSpan={5}>No won lots yet.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </dialog>
    </div>
  );
}
