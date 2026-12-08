import { useEffect, useMemo, useState } from "react";
import type { StaffInventoryRow } from "@cyvra/shared";
import { apiFetch } from "./api.js";

function formatInr(val: string | null | undefined): string {
  if (!val) return "—";
  const n = Number(val);
  return Number.isFinite(n) ? `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}` : val;
}

function downloadRows(filename: string, columns: string[], rows: string[][], format: "xls" | "csv") {
  const esc = (v: string) => `"${String(v ?? "").replaceAll('"', '""')}"`;
  const body = [columns.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\r\n");
  const mime =
    format === "csv" ? "text/csv;charset=utf-8;" : "application/vnd.ms-excel;charset=utf-8";
  const ext = format === "csv" ? ".csv" : ".xls";
  const blob = new Blob([`\uFEFF${body}`], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filename}${ext}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Shared Accounts & Admin row-and-column register of all seller-uploaded devices with full customer details. */
export function InventoryPanel({
  kicker = "Seller Inventory & Customer Register",
  title = "Seller devices & customer details",
  lead = "Every device added individually or via bulk CSV upload, paired with customer profile, KYC/GST verification, CYVRA ERASE fee, and auction status.",
}: {
  kicker?: string;
  title?: string;
  lead?: string;
}) {
  const [rows, setRows] = useState<StaffInventoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("ALL");
  const [status, setStatus] = useState("ALL");

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      setRows(await apiFetch<StaffInventoryRow[]>("/api/v1/admin/inventory"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load seller devices");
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
      if (category !== "ALL" && r.category !== category) return false;
      if (status !== "ALL" && r.status !== status) return false;
      if (!term) return true;
      return [
        r.manufacturer,
        r.model,
        r.serialNumber,
        r.conditionNotes,
        r.accessories,
        r.customerName,
        r.customerEmail,
        r.customerPhone,
        r.customerTaxId,
        r.customerCityState,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(term);
    });
  }, [rows, q, category, status]);

  function handleExport(format: "xls" | "csv") {
    downloadRows(
      "cyvra-bidx-seller-devices-customers",
      [
        "Category",
        "Brand",
        "Model",
        "Serial number",
        "Condition notes",
        "Accessories",
        "Device Status",
        "Grade",
        "CYVRA Erase Add-On",
        "Erase Fee (INR)",
        "Customer Name",
        "Customer Type",
        "Customer Email",
        "Customer Phone",
        "City / State",
        "PAN / GSTIN",
        "Verification",
        "Customer Wallet (INR)",
        "Auction Status",
        "Reserve (INR)",
        "Highest / Sold (INR)",
        "Settlement",
      ],
      filtered.map((r) => [
        r.category,
        r.manufacturer,
        r.model,
        r.serialNumber ?? "",
        r.conditionNotes ?? "",
        r.accessories ?? "",
        r.status,
        r.grade ?? "",
        r.eraseAddonSummary ?? "",
        r.eraseAddonFeeInr ?? "",
        r.customerName,
        r.customerType,
        r.customerEmail,
        r.customerPhone ?? "",
        r.customerCityState ?? "",
        r.customerTaxId ?? "",
        r.customerVerification,
        r.customerWalletBalance,
        r.auctionStatus ?? "",
        r.reservePrice ?? "",
        r.highestBid ?? "",
        r.settlementStatus ?? "",
      ]),
      format,
    );
  }

  return (
    <div className="staff-page">
      <header className="staff-page__header">
        <div>
          <p className="staff-kicker">{kicker}</p>
          <h1>{title}</h1>
          <p className="staff-lead">{lead}</p>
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

      {error && <p className="staff-alert">{error}</p>}

      <section className="staff-toolbar" aria-label="Filter seller devices">
        <input
          type="search"
          placeholder="Search brand, model, serial, customer name, email, PAN/GSTIN…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select aria-label="Filter category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="ALL">All categories</option>
          {["LAPTOP", "DESKTOP", "MOBILE", "TABLET", "SERVER", "NETWORKING", "PERIPHERAL"].map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select aria-label="Filter device status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="ALL">All statuses</option>
          {[
            "DRAFT",
            "MEDIA_PENDING",
            "AWAITING_VERIFICATION",
            "REWORK",
            "AUTHORIZED",
            "LIVE",
            "SOLD",
          ].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </section>

      <div tabIndex={0} role="region" aria-label="Seller devices and customer table" className="staff-table-wrap">
        <table className="staff-table">
          <thead>
            <tr>
              <th>Device &amp; Serial</th>
              <th>Condition &amp; Accessories</th>
              <th>Customer / Seller Details</th>
              <th>CYVRA Erase™</th>
              <th>Status &amp; Grade</th>
              <th>Auction &amp; Settlement</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.deviceId}>
                <td>
                  <strong>
                    {r.manufacturer} {r.model}
                  </strong>
                  <div className="staff-muted-sm">
                    {r.category}
                    {r.serialNumber ? ` · S/N: ${r.serialNumber}` : ""}
                  </div>
                </td>
                <td>
                  <div>{r.conditionNotes || "—"}</div>
                  {r.accessories && <div className="staff-muted-sm">Acc: {r.accessories}</div>}
                </td>
                <td>
                  <strong>{r.customerName}</strong>{" "}
                  <span className={`staff-pill${r.customerType === "CORPORATE" ? " staff-pill--diag" : ""}`}>
                    {r.customerType}
                  </span>
                  <div className="staff-muted-sm">
                    {r.customerEmail}
                    {r.customerPhone ? ` · ${r.customerPhone}` : ""}
                  </div>
                  <div className="staff-muted-sm">
                    {r.customerCityState ?? "No city"} · ID: {r.customerTaxId ?? "—"} ·{" "}
                    {r.customerVerification}
                  </div>
                  <div className="staff-muted-sm">Wallet: {formatInr(r.customerWalletBalance)}</div>
                </td>
                <td>
                  <div>{r.eraseAddonSummary ?? "None"}</div>
                  {r.eraseAddonFeeInr && (
                    <div className="staff-muted-sm">
                      Fee: {formatInr(r.eraseAddonFeeInr)} ({r.eraseAddonStatus})
                    </div>
                  )}
                </td>
                <td>
                  <span className="staff-pill">{r.status}</span>
                  {r.grade && <div className="staff-muted-sm">Grade {r.grade}</div>}
                  <div className="staff-badge-row" style={{ marginTop: "0.2rem" }}>
                    {r.diagnosticVerified && <span className="staff-pill staff-pill--diag">Diag ✓</span>}
                    {r.eraseCertified && <span className="staff-pill staff-pill--ok">Erase™</span>}
                  </div>
                </td>
                <td>
                  {r.auctionId ? (
                    <>
                      <div>
                        {r.auctionStatus} · Reserve {formatInr(r.reservePrice)}
                      </div>
                      <div className="staff-muted-sm">
                        Bid/Sold: {formatInr(r.highestBid)} · {r.settlementStatus}
                      </div>
                    </>
                  ) : (
                    <span className="staff-muted-sm">Not in auction yet</span>
                  )}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6}>No seller devices match your filters.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
