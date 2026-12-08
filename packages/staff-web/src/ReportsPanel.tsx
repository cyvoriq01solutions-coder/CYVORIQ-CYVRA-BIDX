import { useEffect, useState } from "react";
import { apiFetch, ApiClientError } from "./api.js";

export interface ReportMeta {
  key: string;
  title: string;
  audience: string;
}

export interface ReportPayload {
  key: string;
  title: string;
  generatedAt: string;
  columns: string[];
  rows: string[][];
}

function escapeHtml(value: string): string {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function downloadTable(
  filename: string,
  columns: string[],
  rows: string[][],
  format: "xls" | "csv",
) {
  const escape = (v: string) => `"${String(v).replaceAll('"', '""')}"`;
  const lines = [columns.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))];
  const ext = format === "csv" ? ".csv" : ".xls";
  const mime =
    format === "csv" ? "text/csv;charset=utf-8;" : "application/vnd.ms-excel;charset=utf-8";
  const blob = new Blob([`\uFEFF${lines.join("\r\n")}`], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(ext) ? filename : `${filename}${ext}`;
  a.click();
  URL.revokeObjectURL(url);
}

function downloadPdf(title: string, columns: string[], rows: string[][]) {
  const safeTitle = escapeHtml(title);
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${safeTitle}</title>
  <style>
    body{font-family:Georgia,serif;padding:24px;color:#102a43}
    h1{font-size:20px;margin:0 0 8px}
    p{color:#486581;margin:0 0 16px}
    table{border-collapse:collapse;width:100%;font-size:11px}
    th,td{border:1px solid #bcccdc;padding:6px 8px;text-align:left}
    th{background:#d9e2ec}
  </style></head><body>
  <h1>${safeTitle}</h1><p>CYVORIQ SOLUTIONS PVT LTD · CYVRA BidX · ${escapeHtml(new Date().toLocaleString())}</p>
  <table><thead><tr>${columns.map((c) => `<th>${escapeHtml(c)}</th>`).join("")}</tr></thead>
  <tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>
  <script>window.onload=()=>window.print()</script></body></html>`;
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(html);
  w.document.close();
}

/** Shared staff reports catalog with live tabular preview plus .xls and printable PDF export. */
export function ReportsPanel({
  kicker = "CYVORIQ Reporting",
  title = "Reports center",
  lead = "Operational and ledger exports for CYVORIQ staff. Download as Excel-compatible (.xls) or printable PDF.",
  filterKeys,
}: {
  kicker?: string;
  title?: string;
  lead?: string;
  filterKeys?: string[];
}) {
  const [catalog, setCatalog] = useState<ReportMeta[]>([]);
  const [active, setActive] = useState<ReportPayload | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loadingKey, setLoadingKey] = useState<string | null>(null);

  useEffect(() => {
    void apiFetch<ReportMeta[]>("/api/v1/admin/reports")
      .then((items) => {
        setCatalog(filterKeys ? items.filter((i) => filterKeys.includes(i.key)) : items);
      })
      .catch((err) => setMessage(err instanceof Error ? err.message : "Failed to load reports"));
  }, [filterKeys]);

  async function run(key: string) {
    setMessage(null);
    setLoadingKey(key);
    try {
      const report = await apiFetch<ReportPayload>(`/api/v1/admin/reports/${key}`);
      setActive(report);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Report generation failed");
    } finally {
      setLoadingKey(null);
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
      </header>
      {message && <p className="staff-alert">{message}</p>}
      <div className="staff-report-catalog">
        {catalog.map((r) => (
          <button
            key={r.key}
            type="button"
            className="staff-report-card"
            onClick={() => void run(r.key)}
            disabled={loadingKey === r.key}
          >
            <strong>{loadingKey === r.key ? `Loading ${r.title}…` : r.title}</strong>
            <span>{r.audience}</span>
          </button>
        ))}
        {catalog.length === 0 && !message && (
          <p className="staff-lead">No reports available for your desk.</p>
        )}
      </div>

      {active && (
        <section className="staff-report-view">
          <header>
            <div>
              <h2>{active.title}</h2>
              <p>
                Generated {new Date(active.generatedAt).toLocaleString()} · {active.rows.length} rows
              </p>
            </div>
            <div className="staff-page__actions">
              <button
                type="button"
                className="staff-btn"
                onClick={() => downloadTable(active.key, active.columns, active.rows, "xls")}
              >
                Download XLS
              </button>
              <button
                type="button"
                className="staff-btn staff-btn--ghost"
                onClick={() => downloadTable(active.key, active.columns, active.rows, "csv")}
              >
                Download CSV
              </button>
              <button
                type="button"
                className="staff-btn staff-btn--ghost"
                onClick={() => downloadPdf(active.title, active.columns, active.rows)}
              >
                Download PDF
              </button>
            </div>
          </header>
          <div className="staff-table-wrap">
            <table className="staff-table">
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
                {active.rows.length === 0 && (
                  <tr>
                    <td colSpan={Math.max(1, active.columns.length)}>No records in this report.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
