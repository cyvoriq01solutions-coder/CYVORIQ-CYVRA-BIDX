import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { AdminSellerDetail, AdminSellerRow } from "@cyvra/shared";
import { apiFetch, ApiClientError, PORTAL_URLS } from "@cyvra/staff-web";
import { useAuth } from "../auth.js";
import { exportSpreadsheet, formatInr, formatShortDate } from "../lib/format.js";

type DrawerTab = "PROFILE" | "DEVICES" | "AUCTIONS";

/** Master Row-and-Column Sellers Directory (Individual & Corporate) with 360-degree Inspector Drawer. */
export function SellersPage() {
  const { user } = useAuth();
  const isSuper = user?.adminKind === "SUPER";
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const [rows, setRows] = useState<AdminSellerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [kycFilter, setKycFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [otpFilter, setOtpFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("NEWEST");

  const [detail, setDetail] = useState<AdminSellerDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("PROFILE");
  const [rejectReason, setRejectReason] = useState("");
  const [busyAction, setBusyAction] = useState(false);

  async function refresh() {
    setLoading(true);
    try {
      const list = await apiFetch<AdminSellerRow[]>("/api/v1/admin/sellers");
      setRows(list);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to load sellers directory");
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
      if (typeFilter !== "ALL" && r.profileKind !== typeFilter) return false;
      if (kycFilter !== "ALL" && r.verificationStatus !== kycFilter) return false;
      if (statusFilter !== "ALL" && r.accountStatus !== statusFilter) return false;
      if (otpFilter === "VERIFIED" && !r.otpVerified) return false;
      if (otpFilter === "UNVERIFIED" && r.otpVerified) return false;
      if (!term) return true;
      return [
        r.displayName,
        r.businessName,
        r.email,
        r.phone,
        r.panNumber,
        r.gstNumber,
        r.city,
        r.state,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(term);
    });

    return [...out].sort((a, b) => {
      if (sortBy === "DEVICES") return b.devicesTotal - a.devicesTotal;
      if (sortBy === "GMV") return Number(b.soldGmvInr) - Number(a.soldGmvInr);
      if (sortBy === "PENDING") {
        const score = (s: string) => (s === "PENDING" ? 0 : s === "NOT_SUBMITTED" ? 1 : 2);
        return score(a.verificationStatus) - score(b.verificationStatus);
      }
      if (sortBy === "NAME") return a.displayName.localeCompare(b.displayName);
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [rows, q, typeFilter, kycFilter, statusFilter, otpFilter, sortBy]);

  const stats = useMemo(() => {
    return {
      total: rows.length,
      individual: rows.filter((r) => r.profileKind === "INDIVIDUAL").length,
      corporate: rows.filter((r) => r.profileKind === "CORPORATE").length,
      approved: rows.filter((r) => r.verificationStatus === "APPROVED").length,
      pending: rows.filter((r) => r.verificationStatus === "PENDING").length,
      devices: rows.reduce((s, r) => s + r.devicesTotal, 0),
      gmv: rows.reduce((s, r) => s + Number(r.soldGmvInr), 0),
    };
  }, [rows]);

  async function openDrawer(userId: string) {
    setDetailLoading(true);
    setDrawerTab("PROFILE");
    setRejectReason("");
    setDetail(null);
    dialogRef.current?.showModal();
    try {
      const d = await apiFetch<AdminSellerDetail>(`/api/v1/admin/sellers/${userId}`);
      setDetail(d);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Could not load seller profile");
      dialogRef.current?.close();
    } finally {
      setDetailLoading(false);
    }
  }

  function closeDrawer() {
    dialogRef.current?.close();
    setDetail(null);
  }

  async function decideVerification(row: AdminSellerRow, action: "approve" | "reject") {
    if (!row.profileId) {
      setMessage("This seller has not submitted a KYC or Corporate profile yet.");
      return;
    }
    setBusyAction(true);
    setMessage(null);
    try {
      const url =
        row.profileKind === "CORPORATE"
          ? `/api/v1/corporate/${row.profileId}/compliance/${action}`
          : `/api/v1/seller/${row.profileId}/kyc/${action}`;
      await apiFetch(url, {
        method: "POST",
        body:
          action === "reject" && row.profileKind === "INDIVIDUAL"
            ? JSON.stringify({ notes: rejectReason.trim() || "Rejected during admin review" })
            : undefined,
      });
      await refresh();
      if (detail?.summary.userId === row.userId) {
        setDetail(await apiFetch<AdminSellerDetail>(`/api/v1/admin/sellers/${row.userId}`));
      }
      setRejectReason("");
      setMessage(
        `${row.profileKind === "CORPORATE" ? "Corporate compliance" : "Seller KYC"} ${action}d for ${row.displayName}.`,
      );
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Decision failed");
    } finally {
      setBusyAction(false);
    }
  }

  async function toggleAccountStatus(row: AdminSellerRow) {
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
        setDetail(await apiFetch<AdminSellerDetail>(`/api/v1/admin/sellers/${row.userId}`));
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
      "cyvra-bidx-sellers-directory",
      [
        "Seller / Organization",
        "Type",
        "Email",
        "Phone",
        "Verification",
        "OTP Verified",
        "PAN",
        "GSTIN",
        "City",
        "State",
        "Total Devices",
        "Authorized",
        "Sold",
        "Erase Add-Ons",
        "Sold GMV (INR)",
        "Wallet Balance (INR)",
        "Account Status",
        "Joined",
      ],
      filtered.map((r) => [
        r.displayName,
        r.profileKind,
        r.email,
        r.phone ?? "",
        r.verificationStatus,
        r.otpVerified ? "Yes" : "No",
        r.panNumber ?? "",
        r.gstNumber ?? "",
        r.city ?? "",
        r.state ?? "",
        String(r.devicesTotal),
        String(r.devicesAuthorized),
        String(r.devicesSold),
        String(r.eraseOrdersCount),
        r.soldGmvInr,
        r.walletBalanceInr,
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
          <h1>All sellers (Individual &amp; Corporate)</h1>
          <p className="staff-lead">
            Complete row-and-column register of every seller, KYC/GST verification state, single and
            CSV-uploaded devices, CYVRA ERASE orders, and sales payouts.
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

      <section className="staff-metric-grid" aria-label="Seller directory summary">
        <article>
          <h2>Total Sellers</h2>
          <p className="staff-metric">{stats.total}</p>
          <span className="staff-muted-sm">
            {stats.individual} Individual · {stats.corporate} Corporate
          </span>
        </article>
        <article>
          <h2>KYC / Org Approved</h2>
          <p className="staff-metric">{stats.approved}</p>
          <span className="staff-muted-sm">{stats.pending} awaiting approval</span>
        </article>
        <article>
          <h2>Seller Devices Listed</h2>
          <p className="staff-metric">{stats.devices}</p>
          <span className="staff-muted-sm">Single &amp; bulk CSV inventory</span>
        </article>
        {isSuper && (
          <article>
            <h2>Cumulative Seller GMV</h2>
            <p className="staff-metric">{formatInr(stats.gmv)}</p>
            <span className="staff-muted-sm">Closed winning auctions</span>
          </article>
        )}
      </section>

      <section className="staff-toolbar" aria-label="Filter sellers">
        <input
          type="search"
          placeholder="Search name, email, phone, PAN, GSTIN, city…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select aria-label="Seller type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="ALL">All types</option>
          <option value="INDIVIDUAL">Individual / SOHO</option>
          <option value="CORPORATE">Corporate / Fleet</option>
        </select>
        <select aria-label="Verification status" value={kycFilter} onChange={(e) => setKycFilter(e.target.value)}>
          <option value="ALL">All KYC / Compliance</option>
          <option value="APPROVED">Approved</option>
          <option value="PENDING">Pending</option>
          <option value="REJECTED">Rejected</option>
          <option value="NOT_SUBMITTED">Not submitted</option>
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
        <select aria-label="Sort sellers" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          <option value="NEWEST">Sort: Newest joined</option>
          <option value="PENDING">Sort: Pending KYC first</option>
          <option value="DEVICES">Sort: Most devices</option>
          <option value="GMV">Sort: Highest GMV</option>
          <option value="NAME">Sort: Name A–Z</option>
        </select>
      </section>

      <div tabIndex={0} role="region" aria-label="Sellers master table" className="staff-table-wrap">
        <table className="staff-table">
          <thead>
            <tr>
              <th>Seller / Organization</th>
              <th>Verification &amp; OTP</th>
              <th>Tax &amp; Bank IDs</th>
              <th>Location</th>
              <th>Devices Pipeline</th>
              <th>Erase™</th>
              <th>Sales &amp; Wallet</th>
              <th>Account</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.userId}>
                <td>
                  <strong>{r.displayName}</strong>
                  <div className="staff-badge-row" style={{ marginTop: "0.2rem" }}>
                    <span className={`staff-pill${r.profileKind === "CORPORATE" ? " staff-pill--diag" : ""}`}>
                      {r.profileKind}
                    </span>
                  </div>
                  <div className="staff-muted-sm">{r.email}</div>
                  {r.phone && <div className="staff-muted-sm">{r.phone}</div>}
                </td>
                <td>
                  <span
                    className={`staff-pill${
                      r.verificationStatus === "APPROVED"
                        ? " staff-pill--ok"
                        : r.verificationStatus === "PENDING"
                          ? " staff-pill--hub"
                          : r.verificationStatus === "REJECTED"
                            ? " staff-pill--warn"
                            : ""
                    }`}
                  >
                    {r.verificationStatus}
                  </span>
                  <div className="staff-muted-sm" style={{ marginTop: "0.25rem" }}>
                    {r.otpVerified ? "OTP Verified ✓" : "OTP Unverified"}
                  </div>
                </td>
                <td>
                  <div>PAN: {r.panNumber ?? "—"}</div>
                  {r.gstNumber && <div className="staff-muted-sm">GST: {r.gstNumber}</div>}
                  {r.aadhaarLast4 && <div className="staff-muted-sm">Aadhaar: ****{r.aadhaarLast4}</div>}
                  {r.bankIfsc && <div className="staff-muted-sm">IFSC: {r.bankIfsc}</div>}
                </td>
                <td>
                  <div>{[r.city, r.state].filter(Boolean).join(", ") || "—"}</div>
                  <div className="staff-muted-sm">Joined {formatShortDate(r.createdAt)}</div>
                </td>
                <td>
                  <strong>{r.devicesTotal} total</strong>
                  <div className="staff-muted-sm">
                    {r.devicesAwaiting} QC · {r.devicesAuthorized} Auth · {r.devicesLive} Live ·{" "}
                    {r.devicesSold} Sold
                  </div>
                </td>
                <td>{r.eraseOrdersCount}</td>
                <td>
                  <div>Sold: {formatInr(r.soldGmvInr)}</div>
                  <div className="staff-muted-sm">Wallet: {formatInr(r.walletBalanceInr)}</div>
                </td>
                <td>
                  <span className={`staff-pill${r.accountStatus === "ACTIVE" ? " staff-pill--ok" : " staff-pill--warn"}`}>
                    {r.accountStatus}
                  </span>
                </td>
                <td>
                  <div className="staff-page__actions">
                    <button
                      type="button"
                      className="staff-btn"
                      onClick={() => void openDrawer(r.userId)}
                    >
                      Inspect 360°
                    </button>
                    {r.verificationStatus === "PENDING" && r.profileId && (
                      <button
                        type="button"
                        className="staff-btn staff-btn--ghost"
                        disabled={busyAction}
                        onClick={() => void decideVerification(r, "approve")}
                      >
                        Approve
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={9}>No sellers match the current filter criteria.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Micro 360-degree Seller Drill-Down Modal */}
      <dialog
        ref={dialogRef}
        className="staff-drawer"
        onClick={(e) => {
          if (e.target === dialogRef.current) closeDrawer();
        }}
      >
        <div className="staff-drawer__head">
          <div>
            <p className="staff-kicker">Seller 360° Inspector</p>
            <h2 style={{ margin: 0 }}>{detail?.summary.displayName ?? "Loading seller…"}</h2>
            {detail && (
              <p className="staff-muted-sm" style={{ margin: "0.2rem 0 0" }}>
                {detail.summary.profileKind} · {detail.summary.email}
                {detail.summary.phone ? ` · ${detail.summary.phone}` : ""}
              </p>
            )}
          </div>
          <button type="button" className="staff-btn staff-btn--ghost" onClick={closeDrawer}>
            Close ✕
          </button>
        </div>

        {detailLoading && <p className="staff-lead">Loading full seller dossier…</p>}

        {detail && (
          <div className="staff-page">
            <div className="staff-page__actions">
              <div className="staff-segmented" role="tablist">
                {(
                  [
                    ["PROFILE", "Profile & KYC"],
                    ["DEVICES", `Devices (${detail.devices.length})`],
                    ["AUCTIONS", `Auctions (${detail.auctions.length})`],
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
                  Accounts wallet ↗
                </a>
              </div>
            </div>

            {drawerTab === "PROFILE" && (
              <div className="staff-form">
                <div className="staff-kv-grid">
                  <div>
                    <span className="staff-muted-sm">Verification status</span>
                    <strong>{detail.summary.verificationStatus}</strong>
                  </div>
                  <div>
                    <span className="staff-muted-sm">PAN number</span>
                    <strong>{detail.summary.panNumber ?? "—"}</strong>
                  </div>
                  <div>
                    <span className="staff-muted-sm">GSTIN / Aadhaar</span>
                    <strong>
                      {detail.summary.gstNumber ??
                        (detail.summary.aadhaarLast4 ? `****${detail.summary.aadhaarLast4}` : "—")}
                    </strong>
                  </div>
                  <div>
                    <span className="staff-muted-sm">Bank account &amp; IFSC</span>
                    <strong>
                      {detail.bankAccount ? `${detail.bankAccount} (${detail.summary.bankIfsc ?? "—"})` : "—"}
                    </strong>
                  </div>
                  <div>
                    <span className="staff-muted-sm">Address</span>
                    <strong>
                      {[detail.addressLine, detail.summary.city, detail.summary.state, detail.postalCode]
                        .filter(Boolean)
                        .join(", ") || "—"}
                    </strong>
                  </div>
                  <div>
                    <span className="staff-muted-sm">Wallet &amp; Sold GMV</span>
                    <strong>
                      Wallet {formatInr(detail.summary.walletBalanceInr)} · GMV{" "}
                      {formatInr(detail.summary.soldGmvInr)}
                    </strong>
                  </div>
                </div>

                {detail.kycNotes && (
                  <p className="staff-alert">Last KYC note: {detail.kycNotes}</p>
                )}

                {detail.summary.profileId && (
                  <div className="staff-form" style={{ background: "#f8fafc" }}>
                    <label>
                      Rejection / review note (optional)
                      <input
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="e.g. Clearer PAN card or updated GSTIN required"
                      />
                    </label>
                    <div className="staff-page__actions">
                      <button
                        type="button"
                        className="staff-btn"
                        disabled={busyAction || detail.summary.verificationStatus === "APPROVED"}
                        onClick={() => void decideVerification(detail.summary, "approve")}
                      >
                        Approve {detail.summary.profileKind === "CORPORATE" ? "Compliance" : "KYC"}
                      </button>
                      <button
                        type="button"
                        className="staff-btn staff-btn--danger"
                        disabled={busyAction}
                        onClick={() => void decideVerification(detail.summary, "reject")}
                      >
                        Reject {detail.summary.profileKind === "CORPORATE" ? "Compliance" : "KYC"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {drawerTab === "DEVICES" && (
              <div tabIndex={0} role="region" aria-label="Seller uploaded devices" className="staff-table-wrap">
                <table className="staff-table">
                  <thead>
                    <tr>
                      <th>Device &amp; Category</th>
                      <th>Serial / Condition / Accessories</th>
                      <th>CYVRA Erase™</th>
                      <th>Status &amp; Grade</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {detail.devices.map((d) => (
                      <tr key={d.id}>
                        <td>
                          <strong>
                            {d.manufacturer} {d.model}
                          </strong>
                          <div className="staff-muted-sm">{d.category}</div>
                        </td>
                        <td>
                          <div>{d.serialNumber ? `S/N: ${d.serialNumber}` : "—"}</div>
                          {d.conditionNotes && <div className="staff-muted-sm">{d.conditionNotes}</div>}
                          {d.accessories && (
                            <div className="staff-muted-sm">Acc: {d.accessories}</div>
                          )}
                        </td>
                        <td>
                          <div>{d.addonSummary ?? "None"}</div>
                          {d.addonToken && <div className="staff-muted-sm">{d.addonToken}</div>}
                        </td>
                        <td>
                          <span className="staff-pill">{d.status}</span>
                          {d.grade && <div className="staff-muted-sm">Grade {d.grade}</div>}
                        </td>
                        <td>
                          <Link className="staff-btn staff-btn--ghost" to="/desk/verification" onClick={closeDrawer}>
                            Verify →
                          </Link>
                        </td>
                      </tr>
                    ))}
                    {detail.devices.length === 0 && (
                      <tr>
                        <td colSpan={5}>No devices listed by this seller yet.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {drawerTab === "AUCTIONS" && (
              <div tabIndex={0} role="region" aria-label="Seller auctions" className="staff-table-wrap">
                <table className="staff-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Outcome</th>
                      <th>Reserve</th>
                      <th>Low – High Bid</th>
                      <th>Sold / Payout</th>
                      <th>Winner</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.auctions.map((a) => (
                      <tr key={a.auctionId}>
                        <td>
                          <strong>
                            {a.manufacturer} {a.model}
                          </strong>
                        </td>
                        <td>{a.outcome}</td>
                        <td>{formatInr(a.reservePrice)}</td>
                        <td>
                          {formatInr(a.lowestBid)} – {formatInr(a.highestBid)} ({a.bidCount})
                        </td>
                        <td>
                          <div>{formatInr(a.soldPrice)}</div>
                          <div className="staff-muted-sm">Payout: {formatInr(a.sellerPayoutInr)}</div>
                        </td>
                        <td>{a.winningBuyerName ?? "—"}</td>
                      </tr>
                    ))}
                    {detail.auctions.length === 0 && (
                      <tr>
                        <td colSpan={6}>No auctions published by this seller yet.</td>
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
