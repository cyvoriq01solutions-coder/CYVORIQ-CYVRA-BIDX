import { useEffect, useState, type FormEvent } from "react";
import type {
  Device,
  DeviceEvidence,
  DeviceGrade,
  EvidenceReportKind,
  GradePriceRange,
} from "@cyvra/shared";
import { API_URL, apiFetch, ApiClientError } from "@cyvra/staff-web";
import { useAuth } from "../auth.js";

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

/** Split-pane XCQC & CYVRA ERASE device verification workbench for Tech and Super Admin. */
export function VerificationPage() {
  const { accessToken } = useAuth();
  const [queue, setQueue] = useState<Device[]>([]);
  const [gradeRanges, setGradeRanges] = useState<GradePriceRange[]>([]);
  const [selected, setSelected] = useState<Device | null>(null);
  const [activeEvidence, setActiveEvidence] = useState<DeviceEvidence | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewType, setPreviewType] = useState<string | null>(null);

  const [grade, setGrade] = useState<DeviceGrade>("A");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [physicalRequired, setPhysicalRequired] = useState(false);
  const [physicalCompleted, setPhysicalCompleted] = useState(false);
  const [diagnosticVerified, setDiagnosticVerified] = useState(true);
  const [eraseCertified, setEraseCertified] = useState(false);

  const [hubReportKind, setHubReportKind] = useState<EvidenceReportKind>("REPORT_S");
  const [hubCertRef, setHubCertRef] = useState("");
  const [queueFilter, setQueueFilter] = useState<"ALL" | "HUB_WIPE" | "REWORK">("ALL");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const visibleQueue = queue.filter((d) => {
    if (queueFilter === "REWORK") return d.status === "REWORK";
    if (queueFilter === "HUB_WIPE") {
      return (d.addons ?? []).some((a) => a.mode === "MANAGED_HUB" && a.status === "HUB_SCHEDULED");
    }
    return true;
  });

  async function refresh(selectId?: string) {
    const [list, grades] = await Promise.all([
      apiFetch<Device[]>("/api/v1/devices/admin/verification-queue"),
      apiFetch<GradePriceRange[]>("/api/v1/pricing/grades", {}, { auth: false }).catch(
        () => [] as GradePriceRange[],
      ),
    ]);
    setQueue(list);
    setGradeRanges(grades);
    if (selectId) {
      const updated = list.find((d) => d.id === selectId) ?? null;
      if (updated) openDevice(updated, grades);
    }
  }

  useEffect(() => {
    void refresh().catch((err) => setMessage(err instanceof Error ? err.message : "Load failed"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let revoked = false;
    let objectUrl: string | null = null;

    async function loadPreview() {
      setPreviewUrl(null);
      setPreviewType(null);
      if (!selected || !activeEvidence) return;
      if (activeEvidence.url && !activeEvidence.hasData) {
        setPreviewUrl(activeEvidence.url);
        setPreviewType(activeEvidence.contentType);
        return;
      }
      const res = await fetch(
        `${API_URL}/api/v1/devices/${selected.id}/evidence/${activeEvidence.id}/content`,
        {
          headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
        },
      );
      if (!res.ok || revoked) return;
      const blob = await res.blob();
      if (revoked) return;
      objectUrl = URL.createObjectURL(blob);
      setPreviewUrl(objectUrl);
      setPreviewType(activeEvidence.contentType || blob.type);
    }

    void loadPreview();
    return () => {
      revoked = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [selected?.id, activeEvidence, accessToken]);

  function openDevice(d: Device, ranges = gradeRanges) {
    const nextGrade = (d.grade as DeviceGrade) || "A";
    setSelected(d);
    setGrade(nextGrade);
    const matchedRange = ranges.find((r) => r.category === d.category && r.grade === nextGrade);
    setMinPrice(d.priceRangeMin ?? matchedRange?.minPrice ?? "");
    setMaxPrice(d.priceRangeMax ?? matchedRange?.maxPrice ?? "");
    setPhysicalRequired(Boolean(d.physicalRequired));
    setPhysicalCompleted(Boolean(d.physicalCompleted));
    setDiagnosticVerified(d.diagnosticVerified ?? true);
    setEraseCertified(Boolean(d.eraseCertified));
    setAdminNotes(d.adminNotes ?? "");
    const firstEv = d.evidence?.[0] ?? null;
    setActiveEvidence(firstEv);
    setHubReportKind(
      d.category === "MOBILE" || d.category === "TABLET" ? "FINAL_REPORT" : "REPORT_S",
    );
  }

  function handleGradeChange(nextGrade: DeviceGrade) {
    setGrade(nextGrade);
    if (!selected) return;
    const matched = gradeRanges.find((r) => r.category === selected.category && r.grade === nextGrade);
    if (matched) {
      setMinPrice(matched.minPrice);
      setMaxPrice(matched.maxPrice);
    }
  }

  async function uploadHubCert(file: File | null) {
    if (!selected || !file) return;
    setBusy(true);
    setMessage(null);
    try {
      const dataBase64 = await fileToBase64(file);
      await apiFetch(`/api/v1/devices/${selected.id}/evidence`, {
        method: "POST",
        body: JSON.stringify({
          type: "AUDIT_PDF",
          reportKind: hubReportKind,
          fileName: file.name,
          contentType: file.type || "application/pdf",
          dataBase64,
          certificateRef: hubCertRef.trim() || undefined,
          label: `CYVORIQ Hub ${hubReportKind}`,
        }),
      });
      setHubCertRef("");
      if (hubReportKind === "REPORT_S" || hubReportKind === "FINAL_REPORT") {
        setEraseCertified(true);
        setPhysicalCompleted(true);
      }
      await refresh(selected.id);
      setMessage(`Attached ${hubReportKind} certificate from Lab Desk.`);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function review(decision: "AUTHORIZE" | "REWORK" | "REJECT", e?: FormEvent) {
    e?.preventDefault();
    if (!selected) return;
    setBusy(true);
    setMessage(null);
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
          physicalCompleted,
          diagnosticVerified: decision === "AUTHORIZE" ? diagnosticVerified : undefined,
          eraseCertified: decision === "AUTHORIZE" ? eraseCertified : undefined,
        }),
      });
      await refresh();
      setSelected(null);
      setActiveEvidence(null);
      setMessage(`Decision applied: ${decision}`);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Review failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="staff-page">
      <header className="staff-page__header">
        <div>
          <p className="staff-kicker">Technical Inspection Workbench</p>
          <h1>Device verification queue</h1>
          <p className="staff-lead">
            Inspect seller evidence, CSV metadata, and CYVRA ERASE certificates side-by-side before
            assigning grade, valuation band, and auction authorization.
          </p>
        </div>
        <div className="staff-segmented" role="group" aria-label="Filter verification queue">
          {(
            [
              ["ALL", `All (${queue.length})`],
              [
                "HUB_WIPE",
                `Hub Wipe Due (${queue.filter((d) => (d.addons ?? []).some((a) => a.mode === "MANAGED_HUB" && a.status === "HUB_SCHEDULED")).length})`,
              ],
              ["REWORK", `Rework (${queue.filter((d) => d.status === "REWORK").length})`],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              className={`staff-segmented__btn${queueFilter === k ? " is-active" : ""}`}
              onClick={() => setQueueFilter(k)}
            >
              {lbl}
            </button>
          ))}
        </div>
      </header>
      {message && <p className="staff-alert">{message}</p>}

      <div tabIndex={0} role="region" aria-label="Verification queue table" className="staff-table-wrap">
        <table className="staff-table">
          <thead>
            <tr>
              <th>Device &amp; Owner</th>
              <th>Category, Serial &amp; Notes</th>
              <th>CYVRA ERASE / Evidence</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {visibleQueue.map((d) => {
              const addon = d.addons?.[0];
              return (
                <tr key={d.id}>
                  <td>
                    <strong>
                      {d.manufacturer} {d.model}
                    </strong>
                    <div className="staff-muted-sm">{d.owner?.email ?? d.ownerId}</div>
                  </td>
                  <td>
                    <div>
                      {d.category} · {d.serialNumber ?? "No S/N"}
                    </div>
                    {d.conditionNotes && <div className="staff-muted-sm">{d.conditionNotes}</div>}
                    {d.accessories && (
                      <div className="staff-muted-sm">Accessories: {d.accessories}</div>
                    )}
                  </td>
                  <td>
                    <div className="staff-badge-row">
                      <span className="staff-pill staff-pill--diag">
                        {(d.evidence ?? []).length} evidence
                      </span>
                      {addon && addon.mode !== "DECLINED" && (
                        <span className="staff-pill staff-pill--hub">
                          {addon.mode === "MANAGED_HUB" ? "Hub Wipe Requested" : addon.status}
                        </span>
                      )}
                      {d.eraseCertified && (
                        <span className="staff-pill staff-pill--ok">Erase Certified</span>
                      )}
                    </div>
                  </td>
                  <td>{d.status}</td>
                  <td>
                    <button
                      type="button"
                      className="staff-btn staff-btn--ghost"
                      onClick={() => openDevice(d)}
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              );
            })}
            {visibleQueue.length === 0 && (
              <tr>
                <td colSpan={5}>No devices match this verification filter.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <section className="staff-split" aria-label="Split-pane verification workbench">
          <div className="staff-preview-box">
            <div className="staff-page__header">
              <div>
                <p className="staff-kicker">Evidence Viewer</p>
                <h2 style={{ margin: 0 }}>
                  {selected.manufacturer} {selected.model}
                </h2>
                <p className="staff-muted-sm" style={{ margin: "0.25rem 0 0" }}>
                  {selected.category}
                  {selected.serialNumber ? ` · S/N ${selected.serialNumber}` : ""}
                  {selected.owner?.email ? ` · Seller ${selected.owner.email}` : ""}
                </p>
                {(selected.conditionNotes || selected.accessories) && (
                  <p className="staff-muted-sm" style={{ margin: "0.2rem 0 0" }}>
                    {selected.conditionNotes ? `Condition: ${selected.conditionNotes}` : ""}
                    {selected.conditionNotes && selected.accessories ? " · " : ""}
                    {selected.accessories ? `Accessories: ${selected.accessories}` : ""}
                  </p>
                )}
              </div>
            </div>

            <div className="staff-badge-row">
              {(selected.evidence ?? []).map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  className={`staff-btn ${
                    activeEvidence?.id === ev.id ? "" : "staff-btn--ghost"
                  }`}
                  onClick={() => setActiveEvidence(ev)}
                >
                  {ev.type}
                  {ev.reportKind ? ` (${ev.reportKind})` : ""}
                </button>
              ))}
            </div>

            {previewUrl ? (
              previewType?.startsWith("image/") ? (
                <img
                  src={previewUrl}
                  alt={activeEvidence?.fileName ?? "Evidence preview"}
                  className="staff-preview-frame"
                />
              ) : previewType?.includes("pdf") ? (
                <iframe
                  src={previewUrl}
                  title={activeEvidence?.fileName ?? "Evidence PDF"}
                  className="staff-preview-frame"
                />
              ) : (
                <div style={{ padding: "1rem", border: "1px solid #d9e2ec" }}>
                  <a href={previewUrl} target="_blank" rel="noreferrer" className="staff-btn">
                    Open {activeEvidence?.fileName ?? "External Reference"} ↗
                  </a>
                </div>
              )
            ) : (
              <p className="staff-lead">Select an evidence item above to preview.</p>
            )}

            <div className="staff-form" style={{ marginTop: "0.5rem" }}>
              <h3 style={{ margin: 0, fontSize: "0.95rem" }}>
                Lab Desk: Upload CYVRA ERASE Certificate
              </h3>
              <div className="staff-form__grid">
                <label>
                  Report Kind
                  <select
                    value={hubReportKind}
                    onChange={(e) => setHubReportKind(e.target.value as EvidenceReportKind)}
                  >
                    <option value="REPORT_S">Report S (Laptops Sanitization)</option>
                    <option value="FINAL_REPORT">Final Report (Mobile Sanitization)</option>
                    <option value="REPORT_D">Report D (Laptops Diagnostic)</option>
                    <option value="REPORT_1">Report 1 (Mobile Diagnostic)</option>
                  </select>
                </label>
                <label>
                  Certificate Ref
                  <input
                    value={hubCertRef}
                    onChange={(e) => setHubCertRef(e.target.value)}
                    placeholder="CYV-LAB-..."
                  />
                </label>
                <label className="staff-form__full">
                  Attach Report PDF
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    disabled={busy}
                    onChange={(e) => void uploadHubCert(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>
            </div>
          </div>

          <form className="staff-form" onSubmit={(e) => void review("AUTHORIZE", e)}>
            <p className="staff-kicker">Grading &amp; Authorization</p>
            <h2 style={{ margin: 0 }}>Assign Grade &amp; Valuation</h2>
            <div className="staff-form__grid">
              <label>
                Assigned grade
                <select value={grade} onChange={(e) => handleGradeChange(e.target.value as DeviceGrade)}>
                  {(["A_PLUS", "A", "B", "C", "SCRAP"] as DeviceGrade[]).map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Min price (INR)
                <input value={minPrice} onChange={(e) => setMinPrice(e.target.value)} />
              </label>
              <label>
                Max price (INR)
                <input value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
              </label>
              <label className="staff-form__full">
                Reviewer notes
                <textarea rows={3} value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} />
              </label>
              <label className="staff-form__full" style={{ display: "flex", gap: "0.5rem" }}>
                <input
                  type="checkbox"
                  checked={diagnosticVerified}
                  onChange={(e) => setDiagnosticVerified(e.target.checked)}
                />
                Mark XCQC Diagnostic Verified (Report D / Report 1)
              </label>
              <label className="staff-form__full" style={{ display: "flex", gap: "0.5rem" }}>
                <input
                  type="checkbox"
                  checked={eraseCertified}
                  onChange={(e) => setEraseCertified(e.target.checked)}
                />
                Mark CYVRA Erase™ Sanitized (Report S / Final Report confirmed)
              </label>
              <label className="staff-form__full" style={{ display: "flex", gap: "0.5rem" }}>
                <input
                  type="checkbox"
                  checked={physicalRequired}
                  onChange={(e) => setPhysicalRequired(e.target.checked)}
                />
                Physical hub verification required
              </label>
              <label className="staff-form__full" style={{ display: "flex", gap: "0.5rem" }}>
                <input
                  type="checkbox"
                  checked={physicalCompleted}
                  onChange={(e) => setPhysicalCompleted(e.target.checked)}
                />
                Physical / Hub wipe completed
              </label>
            </div>
            <div className="staff-page__actions">
              <button className="staff-btn" type="submit" disabled={busy}>
                Authorize for Auction
              </button>
              <button
                type="button"
                className="staff-btn staff-btn--ghost"
                disabled={busy}
                onClick={() => void review("REWORK")}
              >
                Request rework
              </button>
              <button
                type="button"
                className="staff-btn staff-btn--danger"
                disabled={busy}
                onClick={() => void review("REJECT")}
              >
                Reject
              </button>
              <button
                type="button"
                className="staff-btn staff-btn--ghost"
                onClick={() => {
                  setSelected(null);
                  setActiveEvidence(null);
                }}
              >
                Close
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
