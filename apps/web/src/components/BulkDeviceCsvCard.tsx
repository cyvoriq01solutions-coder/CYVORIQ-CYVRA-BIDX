import { useId, useRef, useState, type DragEvent } from "react";
import type { Device, DeviceCategory } from "@cyvra/shared";
import { apiFetch, ApiClientError } from "../lib/api.js";
import {
  DEVICE_CSV_HEADERS,
  VALID_DEVICE_CATEGORIES,
  downloadDeviceCsvTemplate,
  parseDeviceCsv,
  type ParsedDeviceRow,
} from "../lib/deviceCsv.js";

export interface BatchUploadResult {
  devices: Device[];
  laptopEligibleIds: string[];
  mobileEligibleIds: string[];
}

interface BulkDeviceCsvCardProps {
  /** Label shown in heading and template download, e.g. "My devices" or "Our devices". */
  scopeLabel: string;
  templateFileName: string;
  onUploaded: (result: BatchUploadResult) => void | Promise<void>;
}

const MAX_BATCH_ROWS = 100;

/** Reusable Excel-ready CSV template downloader + validator + bulk device uploader. */
export function BulkDeviceCsvCard({
  scopeLabel,
  templateFileName,
  onUploaded,
}: BulkDeviceCsvCardProps) {
  const fileInputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [rows, setRows] = useState<ParsedDeviceRow[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [pasteMode, setPasteMode] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "info" | "error"; text: string } | null>(null);

  const validRows = rows.filter((r) => r.errors.length === 0 && r.category !== null);
  const invalidRows = rows.filter((r) => r.errors.length > 0 || r.category === null);
  const overLimit = validRows.length > MAX_BATCH_ROWS;

  function loadCsvContent(text: string, sourceLabel: string) {
    setFeedback(null);
    const parsed = parseDeviceCsv(text);
    setRows(parsed);
    setFileName(sourceLabel);
    if (parsed.length === 0) {
      setFeedback({
        kind: "error",
        text: `No device rows found in ${sourceLabel}. Make sure the file has columns: ${DEVICE_CSV_HEADERS.join(", ")}.`,
      });
    }
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    const text = await file.text();
    loadCsvContent(text, file.name);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  }

  function removeRow(index: number) {
    setRows((prev) => prev.filter((_, idx) => idx !== index));
  }

  function clearQueue() {
    setRows([]);
    setFileName(null);
    setPasteText("");
    setFeedback(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function uploadValidRows() {
    if (validRows.length === 0) {
      setFeedback({
        kind: "error",
        text: "Fix or remove invalid rows so at least 1 valid device is ready to upload.",
      });
      return;
    }
    if (overLimit) {
      setFeedback({
        kind: "error",
        text: `Maximum ${MAX_BATCH_ROWS} devices per CSV upload. Split your file or remove extra rows.`,
      });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const payload = validRows.map((r) => ({
        category: r.category as DeviceCategory,
        manufacturer: r.manufacturer,
        model: r.model,
        serialNumber: r.serialNumber,
        conditionNotes: r.conditionNotes,
        accessories: r.accessories,
      }));
      const res = await apiFetch<BatchUploadResult>("/api/v1/devices/batch", {
        method: "POST",
        body: JSON.stringify({ devices: payload }),
      });
      clearQueue();
      setFeedback({
        kind: "info",
        text: `Uploaded ${res.devices.length} device${res.devices.length === 1 ? "" : "s"} into ${scopeLabel}.`,
      });
      await onUploaded(res);
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof ApiClientError ? err.message : "Bulk CSV upload failed",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="portal-form csv-card" aria-label={`Bulk CSV upload for ${scopeLabel}`}>
      <div className="csv-card__head">
        <div>
          <p className="portal-kicker">Excel &amp; CSV Bulk Upload</p>
          <h2>Bulk upload {scopeLabel.toLowerCase()} (.csv)</h2>
          <p className="portal-lead">
            Download the pre-defined <strong>.csv</strong> template, open and fill it in Microsoft
            Excel (or Google Sheets), save as <strong>.csv</strong>, and upload here (up to{" "}
            {MAX_BATCH_ROWS} devices at once).
          </p>
        </div>
        <button
          type="button"
          className="portal__btn portal__btn--ghost"
          onClick={() => downloadDeviceCsvTemplate(templateFileName)}
        >
          Download CSV template ↓
        </button>
      </div>

      <div className="csv-columns-bar">
        <span className="muted">
          <strong>Exact columns:</strong> {DEVICE_CSV_HEADERS.join(" · ")}
        </span>
        <span className="muted">
          <strong>Valid categories:</strong> {VALID_DEVICE_CATEGORIES.join(", ")}
        </span>
      </div>

      <div
        className={`csv-dropzone${dragging ? " is-dragging" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        <label htmlFor={fileInputId} className="csv-dropzone__label">
          <strong>Choose a filled .csv file</strong> or drag &amp; drop it here
          <span className="muted">
            {fileName
              ? `Loaded: ${fileName} (${rows.length} row${rows.length === 1 ? "" : "s"})`
              : "Supports Excel-saved UTF-8 CSV including commas inside Condition notes or Accessories."}
          </span>
        </label>
        <input
          ref={fileInputRef}
          id={fileInputId}
          type="file"
          accept=".csv,text/csv"
          className="csv-dropzone__input"
          onChange={(e) => {
            void handleFile(e.target.files?.[0]);
          }}
        />
        <div className="portal-page__actions">
          <button
            type="button"
            className="portal__btn portal__btn--ghost"
            onClick={() => setPasteMode((prev) => !prev)}
          >
            {pasteMode ? "Hide paste box" : "Or paste CSV rows"}
          </button>
          {rows.length > 0 && (
            <button type="button" className="portal__btn portal__btn--ghost" onClick={clearQueue}>
              Clear preview
            </button>
          )}
        </div>
      </div>

      {pasteMode && (
        <div className="csv-paste-box">
          <label>
            Paste CSV rows (header optional)
            <textarea
              rows={4}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={
                'Category,Brand,Model,Serial number,Condition notes,Accessories\nLAPTOP,Dell,Latitude 5430,DL5430A1,"Clean screen, 85% battery","65W charger, bag"'
              }
            />
          </label>
          <div>
            <button
              type="button"
              className="portal__btn portal__btn--ghost"
              onClick={() => loadCsvContent(pasteText, "pasted CSV")}
              disabled={!pasteText.trim()}
            >
              Preview pasted rows
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <p className={`portal-alert${feedback.kind === "info" ? " portal-alert--info" : ""}`}>
          {feedback.text}
        </p>
      )}

      {rows.length > 0 && (
        <div className="csv-preview">
          <div className="csv-preview__summary">
            <div className="trust-badges">
              <span className="trust-badge trust-badge--erase">
                {validRows.length} ready to upload
              </span>
              {invalidRows.length > 0 && (
                <span className="trust-badge trust-badge--pending">
                  {invalidRows.length} need attention
                </span>
              )}
              {overLimit && (
                <span className="trust-badge trust-badge--pending">
                  Limit {MAX_BATCH_ROWS} rows per upload
                </span>
              )}
            </div>
            <button
              type="button"
              className="portal__btn portal__btn--primary"
              disabled={busy || validRows.length === 0 || overLimit}
              onClick={() => void uploadValidRows()}
            >
              {busy
                ? "Uploading devices…"
                : `Upload ${validRows.length} device${validRows.length === 1 ? "" : "s"}`}
            </button>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-label="CSV device upload preview"
            className="portal-table-wrap"
          >
            <table className="portal-table">
              <thead>
                <tr>
                  <th>Row</th>
                  <th>Category</th>
                  <th>Brand</th>
                  <th>Model</th>
                  <th>Serial number</th>
                  <th>Condition notes</th>
                  <th>Accessories</th>
                  <th>Validation</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((r, idx) => {
                  const ok = r.errors.length === 0 && r.category !== null;
                  return (
                    <tr key={`${r.rowNumber}-${idx}`}>
                      <td>{r.rowNumber}</td>
                      <td>{r.category ?? r.rawCategory ?? "—"}</td>
                      <td>{r.manufacturer || "—"}</td>
                      <td>{r.model || "—"}</td>
                      <td>{r.serialNumber || "—"}</td>
                      <td>{r.conditionNotes || "—"}</td>
                      <td>{r.accessories || "—"}</td>
                      <td>
                        {ok ? (
                          <span className="status-pill status-pill--active">Ready</span>
                        ) : (
                          <span className="status-pill status-pill--rework">
                            {r.errors.join("; ")}
                          </span>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="portal__btn portal__btn--ghost csv-remove-btn"
                          onClick={() => removeRow(idx)}
                          aria-label={`Remove row ${r.rowNumber}`}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
