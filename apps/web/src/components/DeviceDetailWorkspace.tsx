import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type {
  Device,
  DeviceEvidence,
  EraseAddonProduct,
  EvidenceReportKind,
} from "@cyvra/shared";
import { apiFetch, ApiClientError } from "../lib/api.js";
import { EraseAddonModal, type EraseAddonModalTarget } from "./EraseAddonModal.js";

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const s = String(reader.result ?? "");
      const idx = s.indexOf(",");
      resolve(idx >= 0 ? s.slice(idx + 1) : s);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function formatInr(v: string | null | undefined) {
  if (!v) return "—";
  const n = Number(v);
  if (!Number.isFinite(n)) return `₹${v}`;
  return `₹${n.toLocaleString("en-IN")}`;
}

/** Shared Individual Seller & Corporate Asset detail workspace with evidence upload and CYVRA ERASE add-on controls. */
export function DeviceDetailWorkspace({
  deviceId,
  backTo,
  backLabel,
  marketplaceTo,
  toolsTo,
}: {
  deviceId: string | undefined;
  backTo: string;
  backLabel: string;
  marketplaceTo: string;
  toolsTo: string;
}) {
  const [device, setDevice] = useState<Device | null>(null);
  const [evidence, setEvidence] = useState<DeviceEvidence[]>([]);
  const [reportKind, setReportKind] = useState<EvidenceReportKind>("REPORT_D");
  const [certificateRef, setCertificateRef] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [addonModal, setAddonModal] = useState<EraseAddonModalTarget | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    if (!deviceId) return;
    const [d, e] = await Promise.all([
      apiFetch<Device>(`/api/v1/devices/${deviceId}`),
      apiFetch<DeviceEvidence[]>(`/api/v1/devices/${deviceId}/evidence`).catch(
        () => [] as DeviceEvidence[],
      ),
    ]);
    setDevice(d);
    setEvidence(e);
  }

  useEffect(() => {
    void refresh().catch((err) => setMessage(err instanceof Error ? err.message : "Load failed"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deviceId]);

  async function uploadFile(type: "AUDIT_PDF" | "IMAGE", file: File | null) {
    if (!deviceId || !file) return;
    setBusy(true);
    setMessage(null);
    try {
      const dataBase64 = await fileToBase64(file);
      await apiFetch(`/api/v1/devices/${deviceId}/evidence`, {
        method: "POST",
        body: JSON.stringify({
          type,
          reportKind: type === "AUDIT_PDF" ? reportKind : "GENERAL_AUDIT",
          fileName: file.name,
          contentType: file.type || (type === "AUDIT_PDF" ? "application/pdf" : "image/jpeg"),
          dataBase64,
          certificateRef: type === "AUDIT_PDF" && certificateRef.trim() ? certificateRef.trim() : undefined,
          label: type === "AUDIT_PDF" ? `${reportKind.replace("_", " ")} upload` : "Device photo",
        }),
      });
      await refresh();
      setCertificateRef("");
      setMessage(`${type === "AUDIT_PDF" ? "Report PDF" : "Photo"} uploaded cleanly.`);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function addVideo(e: FormEvent) {
    e.preventDefault();
    if (!deviceId || !videoUrl.trim()) return;
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch(`/api/v1/devices/${deviceId}/evidence`, {
        method: "POST",
        body: JSON.stringify({
          type: "VIDEO",
          fileName: "device-walkthrough.mp4",
          contentType: "video/mp4",
          url: videoUrl.trim(),
          label: "Video walkthrough",
        }),
      });
      setVideoUrl("");
      await refresh();
      setMessage("Video reference saved.");
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Could not save video URL");
    } finally {
      setBusy(false);
    }
  }

  async function submitVerification() {
    if (!deviceId) return;
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch(`/api/v1/devices/${deviceId}/submit-verification`, { method: "POST" });
      await refresh();
      setMessage("Submitted to CYVRA Admin Verification Workbench.");
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Submit failed");
    } finally {
      setBusy(false);
    }
  }

  if (!device) {
    return (
      <div className="portal-page">
        <p className="portal-lead">{message ?? "Loading device…"}</p>
        <Link to={backTo}>← Back to {backLabel}</Link>
      </div>
    );
  }

  const activeAddon = device.addons?.[0];
  const hasHubAddon = (device.addons ?? []).some((a) => a.mode === "MANAGED_HUB");
  const hasPdf = evidence.some((e) => e.type === "AUDIT_PDF");
  const hasImage = evidence.some((e) => e.type === "IMAGE");
  const canSubmit =
    ["DRAFT", "MEDIA_PENDING", "REWORK"].includes(device.status) && hasImage && (hasPdf || hasHubAddon);

  const applicableProduct: EraseAddonProduct | null = device.applicableAddonProduct ?? null;

  return (
    <div className="portal-page">
      <header className="portal-page__header">
        <div>
          <p className="portal-kicker">
            <Link to={backTo}>{backLabel}</Link> · {device.status}
          </p>
          <h1>
            {device.manufacturer} {device.model}
          </h1>
          <p className="portal-lead">
            {device.category}
            {device.serialNumber ? ` · S/N ${device.serialNumber}` : ""}
          </p>
          <div className="trust-badges" style={{ marginTop: "0.6rem" }}>
            {device.diagnosticVerified && (
              <span className="trust-badge trust-badge--diag">XCQC Diagnostic Verified</span>
            )}
            {device.eraseCertified && (
              <span className="trust-badge trust-badge--erase">CYVRA Erase™ Sanitized</span>
            )}
            {activeAddon && activeAddon.mode !== "DECLINED" && !device.eraseCertified && (
              <span className="trust-badge trust-badge--pending">
                {activeAddon.product === "CYVRA_ERASE_LAPTOPS"
                  ? "CYVRA ERASE - Laptops"
                  : "CYVRA ERASE - Mobile"}{" "}
                ({activeAddon.status.replaceAll("_", " ")})
              </span>
            )}
          </div>
        </div>
        {applicableProduct && (!activeAddon || activeAddon.mode === "DECLINED") && (
          <button
            type="button"
            className="portal__btn portal__btn--primary"
            onClick={() => setAddonModal({ product: applicableProduct, device })}
          >
            Add{" "}
            {applicableProduct === "CYVRA_ERASE_LAPTOPS"
              ? "CYVRA ERASE - Laptops"
              : "CYVRA ERASE - Mobile"}
          </button>
        )}
      </header>

      {message && <p className="portal-alert">{message}</p>}

      {(device.grade || device.priceRangeMin) && (
        <div className="journey-banner journey-banner--success">
          <strong>Grade {device.grade ?? "—"}</strong>
          <span>
            Authorized estimate {formatInr(device.priceRangeMin)} – {formatInr(device.priceRangeMax)}
            {device.priceRangeOverridden ? " (Admin override)" : ""}
          </span>
          {(device.status === "AUTHORIZED" || device.status === "ACTIVE") && (
            <Link className="portal__btn portal__btn--primary" to={marketplaceTo}>
              Publish to Auction →
            </Link>
          )}
        </div>
      )}

      {device.adminNotes && (
        <div className="portal-alert" style={{ marginBottom: "1.25rem" }}>
          <strong>Reviewer note:</strong> {device.adminNotes}
          {device.physicalRequired ? " · Physical hub verification required" : ""}
        </div>
      )}

      {activeAddon && activeAddon.mode !== "DECLINED" && (
        <section className="portal-form" aria-label="CYVRA ERASE Protection Status">
          <h2>
            1. Protection Plan:{" "}
            {activeAddon.product === "CYVRA_ERASE_LAPTOPS"
              ? "CYVRA ERASE - Laptops"
              : "CYVRA ERASE - Mobile"}
          </h2>
          <p className="portal-lead">
            Mode: <strong>{activeAddon.mode.replace("_", " ")}</strong> · Status:{" "}
            <strong>{activeAddon.status.replaceAll("_", " ")}</strong> · Fee: ₹{activeAddon.feeInr}{" "}
            ({activeAddon.billingType === "WALLET" ? "Paid via wallet" : "Deducted at settlement"})
          </p>
          {activeAddon.activationToken && (
            <div className="addon-token-box">
              <span>Activation token for {activeAddon.product === "CYVRA_ERASE_LAPTOPS" ? "cyvra.co.in" : "cyvoriq.co.in"}:</span>
              <span className="addon-token-code">{activeAddon.activationToken}</span>
            </div>
          )}
          <div>
            <Link to={toolsTo}>Open CYVRA Erase™ &amp; XCQC tools hub →</Link>
          </div>
        </section>
      )}

      <section className="portal-section">
        <h2>2. Evidence &amp; Verification Package</h2>
        <p className="portal-lead">
          Reports distinguish diagnostics (Report A / D / 1) from sanitization proof (Report S /
          Final Report). Upload at least one photo and a report PDF (or schedule a Managed Hub
          wipe above).
        </p>

        <div className="portal-form" style={{ marginTop: "0.75rem" }}>
          <div className="portal-form__grid">
            <label>
              Report classification
              <select
                value={reportKind}
                onChange={(e) => setReportKind(e.target.value as EvidenceReportKind)}
              >
                <option value="REPORT_D">Report D — Windows Diagnostic Evidence</option>
                <option value="REPORT_S">Report S — Windows Sanitization Proof</option>
                <option value="REPORT_1">Report 1 — Mobile Device Verification</option>
                <option value="FINAL_REPORT">Final Report — Mobile Sanitization Proof</option>
                <option value="REPORT_A">Report A — Pre-Sanitization Intake</option>
                <option value="GENERAL_AUDIT">General Audit / Third-Party PDF</option>
              </select>
            </label>
            <label>
              Certificate / Erase ref (optional)
              <input
                value={certificateRef}
                onChange={(e) => setCertificateRef(e.target.value)}
                placeholder="CYV-CERT-..."
              />
            </label>
            <label>
              Upload PDF report
              <input
                type="file"
                accept="application/pdf,.pdf"
                disabled={busy}
                onChange={(e) => void uploadFile("AUDIT_PDF", e.target.files?.[0] ?? null)}
              />
            </label>
            <label>
              Upload device photo (required)
              <input
                type="file"
                accept="image/*"
                disabled={busy}
                onChange={(e) => void uploadFile("IMAGE", e.target.files?.[0] ?? null)}
              />
            </label>
          </div>
        </div>

        <form className="portal-form" onSubmit={addVideo}>
          <label>
            Walkthrough video URL (optional)
            <input
              type="url"
              placeholder="https://…"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
            />
          </label>
          <div>
            <button className="portal__btn portal__btn--ghost" type="submit" disabled={busy}>
              Save video reference
            </button>
          </div>
        </form>

        <ul className="evidence-list">
          {evidence.map((ev) => (
            <li key={ev.id}>
              <strong>{ev.type}</strong>
              {ev.reportKind ? ` [${ev.reportKind}]` : ""} — {ev.fileName}
              {ev.certificateRef ? ` · Ref: ${ev.certificateRef}` : ""}
            </li>
          ))}
          {evidence.length === 0 && <li>No evidence files uploaded yet.</li>}
        </ul>
      </section>

      <section className="portal-section">
        <h2>3. Submit for Admin Verification</h2>
        <p className="portal-lead">
          {!hasImage && "Missing: at least 1 device photo. "}
          {!hasPdf && !hasHubAddon && "Missing: Report PDF or Managed Hub Wipe add-on. "}
          {canSubmit && "Evidence ready — submit for CYVRA Admin grading & auction authorization."}
        </p>
        <button
          type="button"
          className="portal__btn portal__btn--primary"
          disabled={!canSubmit || busy}
          onClick={() => void submitVerification()}
        >
          {device.status === "AWAITING_VERIFICATION"
            ? "Awaiting Admin Review"
            : "Submit for Verification"}
        </button>
      </section>

      <EraseAddonModal
        target={addonModal}
        onClose={() => setAddonModal(null)}
        onCompleted={() => {
          void refresh();
          setMessage("CYVRA ERASE selection saved.");
        }}
      />
    </div>
  );
}
