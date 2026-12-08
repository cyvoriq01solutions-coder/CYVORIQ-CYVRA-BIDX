/** Shared formatting and spreadsheet export helpers for CYVRA Admin screens. */

export function formatInr(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return String(value);
  return `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function exportSpreadsheet(
  filename: string,
  columns: string[],
  rows: string[][],
  format: "xls" | "csv" = "xls",
): void {
  const escape = (v: string) => `"${String(v ?? "").replaceAll('"', '""')}"`;
  const csvBody = [columns.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join(
    "\r\n",
  );
  const mime =
    format === "csv"
      ? "text/csv;charset=utf-8;"
      : "application/vnd.ms-excel;charset=utf-8";
  const ext = format === "csv" ? ".csv" : ".xls";
  const blob = new Blob([`\uFEFF${csvBody}`], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(ext) ? filename : `${filename}${ext}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
