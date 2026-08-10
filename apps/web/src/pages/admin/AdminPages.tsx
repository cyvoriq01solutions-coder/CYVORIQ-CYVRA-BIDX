import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type { Auction, Device, OrganizationProfile, SellerProfile } from "@cyvra/shared";
import { useAuth } from "../../auth/AuthContext.js";
import { apiFetch, ApiClientError } from "../../lib/api.js";
import type { DeviceGrade } from "@cyvra/shared";
import "../../admin.css";

interface DashboardData {
  me: { email: string; role: string; adminKind: string | null };
  metrics: {
    usersTotal: number;
    kycPending: number;
    devicesAwaiting: number;
    devicesRework: number;
    devicesAuthorized: number;
    evidenceUploads: number;
    walletsActive: number;
    walletsFrozen: number;
    auctionsLive: number;
    allowlistPending: number;
    cyvoriqApprovalsPending: number;
  };
}

interface AllowlistRow {
  id: string;
  email: string;
  adminKind: "SUPER" | "TECH" | "ACCOUNTS";
  notes: string | null;
  claimedAt: string | null;
  createdAt: string;
}

interface ReportMeta {
  key: string;
  title: string;
  audience: string;
}

interface ReportPayload {
  key: string;
  title: string;
  generatedAt: string;
  columns: string[];
  rows: string[][];
}

function downloadCsv(filename: string, columns: string[], rows: string[][]) {
  const escape = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [columns.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))];
  const blob = new Blob([lines.join("\n")], { type: "application/vnd.ms-excel;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".xls") ? filename : `${filename}.xls`;
  a.click();
  URL.revokeObjectURL(url);
}

function downloadPdf(title: string, columns: string[], rows: string[][]) {
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title>
  <style>
    body{font-family:Georgia,serif;padding:24px;color:#102a43}
    h1{font-size:20px;margin:0 0 8px}
    p{color:#486581;margin:0 0 16px}
    table{border-collapse:collapse;width:100%;font-size:11px}
    th,td{border:1px solid #bcccdc;padding:6px 8px;text-align:left}
    th{background:#d9e2ec}
  </style></head><body>
  <h1>${title}</h1><p>CYVORIQ SOLUTIONS PVT LTD · CYVRA BidX · ${new Date().toLocaleString()}</p>
  <table><thead><tr>${columns.map((c) => `<th>${c}</th>`).join("")}</tr></thead>
  <tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>
  <script>window.onload=()=>window.print()</script></body></html>`;
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(html);
  w.document.close();
}

export function AdminDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const kind = user?.adminKind ?? (user?.role === "ACCOUNTS" ? "ACCOUNTS" : "TECH");

  useEffect(() => {
    void apiFetch<DashboardData>("/api/v1/admin/dashboard")
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load dashboard"));
  }, []);

  const m = data?.metrics;

  return (
    <div className="admin-page">
      <header className="admin-page__header">
        <div>
          <p className="admin-kicker">
            {kind === "SUPER" ? "Super Admin" : kind === "ACCOUNTS" ? "Accounts desk" : "Tech Admin"}
          </p>
          <h1>
            {kind === "SUPER"
              ? "Executive operations dashboard"
              : kind === "ACCOUNTS"
                ? "CYVORIQ Accounts control"
                : "Approvals & verification desk"}
          </h1>
          <p className="admin-lead">
            Signed in as {user?.email}. Light-blue workspace with deep-orange accents for CYVORIQ staff.
          </p>
        </div>
      </header>
      {error && <p className="admin-alert">{error}</p>}

      {kind === "TECH" && m && (
        <div className="admin-metric-grid">
          <article>
            <h2>KYC pending</h2>
            <p className="admin-metric">{m.kycPending}</p>
            <Link to="/admin/kyc">Open KYC queue →</Link>
          </article>
          <article>
            <h2>Device verification pending</h2>
            <p className="admin-metric">{m.devicesAwaiting}</p>
            <Link to="/admin/verification">Review devices →</Link>
          </article>
          <article>
            <h2>Rework requested</h2>
            <p className="admin-metric">{m.devicesRework}</p>
          </article>
          <article>
            <h2>Evidence uploads</h2>
            <p className="admin-metric">{m.evidenceUploads}</p>
          </article>
          <article>
            <h2>CYVORIQ approvals outstanding</h2>
            <p className="admin-metric">{m.cyvoriqApprovalsPending}</p>
            <p>KYC + device reviews waiting on the team.</p>
          </article>
          <article>
            <h2>Users uploading / registered</h2>
            <p className="admin-metric">{m.usersTotal}</p>
          </article>
        </div>
      )}

      {kind === "ACCOUNTS" && m && (
        <div className="admin-metric-grid">
          <article>
            <h2>Active wallets</h2>
            <p className="admin-metric">{m.walletsActive}</p>
            <Link to="/admin/wallets">Manage wallets →</Link>
          </article>
          <article>
            <h2>Frozen wallets</h2>
            <p className="admin-metric">{m.walletsFrozen}</p>
          </article>
          <article>
            <h2>Live auctions (escrow later)</h2>
            <p className="admin-metric">{m.auctionsLive}</p>
          </article>
          <article>
            <h2>Reports</h2>
            <p>Export wallet and auction ledgers.</p>
            <Link to="/admin/reports">Generate reports →</Link>
          </article>
        </div>
      )}

      {kind === "SUPER" && m && (
        <div className="admin-metric-grid">
          <article>
            <h2>Platform users</h2>
            <p className="admin-metric">{m.usersTotal}</p>
          </article>
          <article>
            <h2>Approvals outstanding</h2>
            <p className="admin-metric">{m.cyvoriqApprovalsPending}</p>
            <Link to="/admin/kyc">KYC</Link> · <Link to="/admin/verification">Devices</Link>
          </article>
          <article>
            <h2>Authorized devices</h2>
            <p className="admin-metric">{m.devicesAuthorized}</p>
          </article>
          <article>
            <h2>Wallets</h2>
            <p className="admin-metric">{m.walletsActive}</p>
            <Link to="/admin/wallets">Accounts →</Link>
          </article>
          <article>
            <h2>Staff seats waiting</h2>
            <p className="admin-metric">{m.allowlistPending}</p>
            <Link to="/admin/staff">Authorize emails →</Link>
          </article>
          <article>
            <h2>Reports center</h2>
            <p>XLS / PDF exports for leadership and ops.</p>
            <Link to="/admin/reports">Open reports →</Link>
          </article>
        </div>
      )}
    </div>
  );
}

export function AdminStaffPage() {
  const [rows, setRows] = useState<AllowlistRow[]>([]);
  const [email, setEmail] = useState("");
  const [adminKind, setAdminKind] = useState<"SUPER" | "TECH" | "ACCOUNTS">("TECH");
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  async function refresh() {
    setRows(await apiFetch<AllowlistRow[]>("/api/v1/admin/allowlist"));
  }

  useEffect(() => {
    void refresh().catch((err) => setMessage(err instanceof Error ? err.message : "Load failed"));
  }, []);

  async function add(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    try {
      await apiFetch("/api/v1/admin/allowlist", {
        method: "POST",
        body: JSON.stringify({ email, adminKind, notes: notes || undefined }),
      });
      setEmail("");
      setNotes("");
      await refresh();
      setMessage("Email authorized. They can now register at /admin/register.");
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Could not authorize email");
    }
  }

  async function remove(id: string) {
    setMessage(null);
    try {
      await apiFetch(`/api/v1/admin/allowlist/${id}`, { method: "DELETE" });
      await refresh();
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Delete failed");
    }
  }

  return (
    <div className="admin-page">
      <h1>Authorize staff emails</h1>
      <p className="admin-lead">
        Super Admin only. Allowed domains: <code>@cyvoriq.in</code> and <code>@cyvoriq.com</code>.
      </p>
      {message && <p className="admin-alert">{message}</p>}
      <form className="admin-form" onSubmit={add}>
        <div className="admin-form__grid">
          <label>
            Email
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@cyvoriq.com"
            />
          </label>
          <label>
            Desk
            <select
              value={adminKind}
              onChange={(e) => setAdminKind(e.target.value as "SUPER" | "TECH" | "ACCOUNTS")}
            >
              <option value="SUPER">SUPER</option>
              <option value="TECH">TECH (approvals)</option>
              <option value="ACCOUNTS">ACCOUNTS</option>
            </select>
          </label>
          <label className="admin-form__full">
            Notes
            <input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
        </div>
        <button className="admin-btn" type="submit">
          Authorize email
        </button>
      </form>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Email</th>
              <th>Kind</th>
              <th>Claimed</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.email}</td>
                <td>{r.adminKind}</td>
                <td>{r.claimedAt ? new Date(r.claimedAt).toLocaleString() : "Waiting to register"}</td>
                <td>
                  <button type="button" className="admin-btn admin-btn--ghost" onClick={() => void remove(r.id)}>
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminReportsPage() {
  const [catalog, setCatalog] = useState<ReportMeta[]>([]);
  const [active, setActive] = useState<ReportPayload | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void apiFetch<ReportMeta[]>("/api/v1/admin/reports")
      .then(setCatalog)
      .catch((err) => setMessage(err instanceof Error ? err.message : "Load failed"));
  }, []);

  async function run(key: string) {
    setMessage(null);
    try {
      const report = await apiFetch<ReportPayload>(`/api/v1/admin/reports/${key}`);
      setActive(report);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Report failed");
    }
  }

  return (
    <div className="admin-page">
      <h1>Reports center</h1>
      <p className="admin-lead">
        Planned exports for ops and leadership. Download as Excel-compatible (.xls) or printable PDF.
        Keys can be extended later without changing the portal shell.
      </p>
      {message && <p className="admin-alert">{message}</p>}
      <div className="admin-report-catalog">
        {catalog.map((r) => (
          <button key={r.key} type="button" className="admin-report-card" onClick={() => void run(r.key)}>
            <strong>{r.title}</strong>
            <span>{r.audience}</span>
          </button>
        ))}
      </div>
      {active && (
        <section className="admin-report-view">
          <header>
            <div>
              <h2>{active.title}</h2>
              <p>Generated {new Date(active.generatedAt).toLocaleString()} · {active.rows.length} rows</p>
            </div>
            <div className="admin-page__actions">
              <button
                type="button"
                className="admin-btn"
                onClick={() => downloadCsv(active.key, active.columns, active.rows)}
              >
                Download XLS
              </button>
              <button
                type="button"
                className="admin-btn admin-btn--ghost"
                onClick={() => downloadPdf(active.title, active.columns, active.rows)}
              >
                Download PDF
              </button>
            </div>
          </header>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  {active.columns.map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {active.rows.slice(0, 200).map((row, i) => (
                  <tr key={i}>
                    {row.map((cell, j) => (
                      <td key={j}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

export function AdminWalletsPage() {
  // Re-export accounts UI inside admin shell
  const [wallets, setWallets] = useState<
    Array<{ id: string; balance: string; status: string; user?: { email: string; role: string } }>
  >([]);
  const [email, setEmail] = useState("");
  const [amount, setAmount] = useState("1000");
  const [reason, setReason] = useState("Manual adjustment");
  const [type, setType] = useState<"CREDIT" | "DEBIT">("CREDIT");
  const [message, setMessage] = useState<string | null>(null);

  async function refresh() {
    setWallets(await apiFetch("/api/v1/wallets"));
  }

  useEffect(() => {
    void refresh().catch((err) => setMessage(err instanceof Error ? err.message : "Load failed"));
  }, []);

  async function adjust(e: FormEvent) {
    e.preventDefault();
    try {
      await apiFetch("/api/v1/wallets/adjust", {
        method: "POST",
        body: JSON.stringify({ email, type, amount: Number(amount), reason }),
      });
      await refresh();
      setMessage(`${type} applied`);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Adjust failed");
    }
  }

  return (
    <div className="admin-page">
      <h1>Accounts · wallets</h1>
      <p className="admin-lead">Pre-escrow wallet ledger for CYVORIQ Accounts staff.</p>
      {message && <p className="admin-alert">{message}</p>}
      <form className="admin-form" onSubmit={adjust}>
        <div className="admin-form__grid">
          <label>
            User email
            <input required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label>
            Type
            <select value={type} onChange={(e) => setType(e.target.value as "CREDIT" | "DEBIT")}>
              <option value="CREDIT">CREDIT</option>
              <option value="DEBIT">DEBIT</option>
            </select>
          </label>
          <label>
            Amount
            <input required value={amount} onChange={(e) => setAmount(e.target.value)} />
          </label>
          <label className="admin-form__full">
            Reason
            <input required value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
        </div>
        <button className="admin-btn" type="submit">
          Post adjustment
        </button>
      </form>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Email</th>
              <th>Role</th>
              <th>Balance</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {wallets.map((w) => (
              <tr key={w.id}>
                <td>{w.user?.email}</td>
                <td>{w.user?.role}</td>
                <td>₹{w.balance}</td>
                <td>{w.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---- Existing ops pages restyled ----

export function AdminKycPage() {
  const [pending, setPending] = useState<SellerProfile[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  async function refresh() {
    setPending(await apiFetch<SellerProfile[]>("/api/v1/seller/admin/pending"));
  }

  useEffect(() => {
    void refresh().catch((err) => setMessage(err instanceof Error ? err.message : "Load failed"));
  }, []);

  async function decide(id: string, action: "approve" | "reject") {
    try {
      await apiFetch(`/api/v1/seller/${id}/kyc/${action}`, {
        method: "POST",
        body: action === "reject" ? JSON.stringify({ notes: "Rejected by admin" }) : undefined,
      });
      await refresh();
      setMessage(`KYC ${action}d`);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Action failed");
    }
  }

  return (
    <div className="admin-page">
      <h1>Seller KYC queue</h1>
      <p className="admin-lead">Tech Admin approvals for Individual / seller profiles.</p>
      {message && <p className="admin-alert">{message}</p>}
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Seller</th>
              <th>PAN</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {pending.map((s) => (
              <tr key={s.id}>
                <td>
                  <strong>{s.displayName}</strong>
                </td>
                <td>{s.panNumber ?? "—"}</td>
                <td>{s.kycStatus}</td>
                <td className="admin-page__actions">
                  <button type="button" className="admin-btn" onClick={() => void decide(s.id, "approve")}>
                    Approve
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn--ghost"
                    onClick={() => void decide(s.id, "reject")}
                  >
                    Reject
                  </button>
                </td>
              </tr>
            ))}
            {pending.length === 0 && (
              <tr>
                <td colSpan={4}>No pending KYC.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminVerificationPage() {
  const [queue, setQueue] = useState<Device[]>([]);
  const [selected, setSelected] = useState<Device | null>(null);
  const [grade, setGrade] = useState<DeviceGrade>("A");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [physicalRequired, setPhysicalRequired] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const list = await apiFetch<Device[]>("/api/v1/devices/admin/verification-queue");
    setQueue(list);
  }

  useEffect(() => {
    void refresh().catch((err) => setMessage(err instanceof Error ? err.message : "Load failed"));
  }, []);

  async function review(decision: "AUTHORIZE" | "REWORK" | "REJECT") {
    if (!selected) return;
    setBusy(true);
    try {
      await apiFetch(`/api/v1/devices/${selected.id}/review`, {
        method: "POST",
        body: JSON.stringify({
          decision,
          grade: decision === "AUTHORIZE" ? grade : undefined,
          priceRangeMin: minPrice ? Number(minPrice) : undefined,
          priceRangeMax: maxPrice ? Number(maxPrice) : undefined,
          adminNotes: adminNotes || undefined,
          physicalRequired,
        }),
      });
      await refresh();
      setSelected(null);
      setMessage(`Decision: ${decision}`);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Review failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-page">
      <h1>Device verification</h1>
      <p className="admin-lead">Remote review of evidence before auction authorization.</p>
      {message && <p className="admin-alert">{message}</p>}
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Device</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {queue.map((d) => (
              <tr key={d.id}>
                <td>
                  {d.manufacturer} {d.model}
                </td>
                <td>{d.status}</td>
                <td>
                  <button
                    type="button"
                    className="admin-btn admin-btn--ghost"
                    onClick={() => {
                      setSelected(d);
                      setGrade((d.grade as DeviceGrade) || "A");
                      setMinPrice(d.priceRangeMin ?? "");
                      setMaxPrice(d.priceRangeMax ?? "");
                    }}
                  >
                    Review
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {selected && (
        <form
          className="admin-form"
          onSubmit={(e) => {
            e.preventDefault();
            void review("AUTHORIZE");
          }}
        >
          <h2>
            {selected.manufacturer} {selected.model}
          </h2>
          <div className="admin-form__grid">
            <label>
              Grade
              <select value={grade} onChange={(e) => setGrade(e.target.value as DeviceGrade)}>
                {(["A_PLUS", "A", "B", "C", "SCRAP"] as DeviceGrade[]).map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Min price
              <input value={minPrice} onChange={(e) => setMinPrice(e.target.value)} />
            </label>
            <label>
              Max price
              <input value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
            </label>
            <label className="admin-form__full">
              Notes
              <textarea rows={3} value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} />
            </label>
            <label>
              <input
                type="checkbox"
                checked={physicalRequired}
                onChange={(e) => setPhysicalRequired(e.target.checked)}
              />{" "}
              Physical verification flag
            </label>
          </div>
          <div className="admin-page__actions">
            <button className="admin-btn" type="submit" disabled={busy}>
              Authorize
            </button>
            <button type="button" className="admin-btn admin-btn--ghost" disabled={busy} onClick={() => void review("REWORK")}>
              Rework
            </button>
            <button type="button" className="admin-btn admin-btn--ghost" disabled={busy} onClick={() => void review("REJECT")}>
              Reject
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function AdminCompliancePage() {
  const [orgId, setOrgId] = useState("");
  const [org, setOrg] = useState<OrganizationProfile | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function lookup(e: FormEvent) {
    e.preventDefault();
    try {
      setOrg(await apiFetch(`/api/v1/corporate/${orgId.trim()}`));
    } catch (err) {
      setOrg(null);
      setMessage(err instanceof ApiClientError ? err.message : "Lookup failed");
    }
  }

  async function decide(action: "approve" | "reject") {
    if (!org) return;
    try {
      setOrg(await apiFetch(`/api/v1/corporate/${org.id}/compliance/${action}`, { method: "POST" }));
      setMessage(`Compliance ${action}d`);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Action failed");
    }
  }

  return (
    <div className="admin-page">
      <h1>Enterprise compliance</h1>
      {message && <p className="admin-alert">{message}</p>}
      <form className="admin-form" onSubmit={lookup}>
        <label>
          Organization ID
          <input required value={orgId} onChange={(e) => setOrgId(e.target.value)} />
        </label>
        <button className="admin-btn" type="submit">
          Look up
        </button>
      </form>
      {org && (
        <div>
          <h2>{org.legalName}</h2>
          <p>Status: {org.complianceStatus}</p>
          <div className="admin-page__actions">
            <button type="button" className="admin-btn" onClick={() => void decide("approve")}>
              Approve
            </button>
            <button type="button" className="admin-btn admin-btn--ghost" onClick={() => void decide("reject")}>
              Reject
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminMarketplacePage() {
  const [auctions, setAuctions] = useState<Auction[]>([]);
  useEffect(() => {
    void apiFetch<Auction[]>("/api/v1/auctions").then(setAuctions).catch(() => setAuctions([]));
  }, []);
  return (
    <div className="admin-page">
      <h1>Marketplace oversight</h1>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Auction</th>
              <th>Status</th>
              <th>Reserve</th>
              <th>Highest</th>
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
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function useAdminNavLinks() {
  const { user } = useAuth();
  return useMemo(() => {
    const kind = user?.adminKind ?? (user?.role === "ACCOUNTS" ? "ACCOUNTS" : "TECH");
    type Nav = { to: string; label: string; end?: boolean };
    const base: Nav[] = [{ to: "/admin", label: "Dashboard", end: true }];
    if (kind === "SUPER") {
      return [
        ...base,
        { to: "/admin/staff", label: "Staff emails" },
        { to: "/admin/kyc", label: "KYC" },
        { to: "/admin/verification", label: "Verification" },
        { to: "/admin/wallets", label: "Accounts" },
        { to: "/admin/reports", label: "Reports" },
        { to: "/admin/marketplace", label: "Marketplace" },
      ];
    }
    if (kind === "ACCOUNTS") {
      return [
        ...base,
        { to: "/admin/wallets", label: "Wallets" },
        { to: "/admin/reports", label: "Reports" },
      ];
    }
    return [
      ...base,
      { to: "/admin/kyc", label: "KYC queue" },
      { to: "/admin/verification", label: "Verification" },
      { to: "/admin/compliance", label: "Compliance" },
      { to: "/admin/reports", label: "Reports" },
    ];
  }, [user?.adminKind, user?.role]);
}
