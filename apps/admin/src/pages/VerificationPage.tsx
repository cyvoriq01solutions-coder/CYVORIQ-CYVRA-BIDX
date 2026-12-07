import { useEffect, useState } from "react";
import type { Device, DeviceGrade } from "@cyvra/shared";
import { apiFetch, ApiClientError } from "@cyvra/staff-web";

/** XCQC & diagnostic device verification review queue before auction authorization. */
export function VerificationPage() {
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
        }),
      });
      await refresh();
      setSelected(null);
      setAdminNotes("");
      setMessage(`Decision applied: ${decision}`);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Review failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="staff-page">
      <div>
        <p className="staff-kicker">Technical inspection</p>
        <h1>Device verification queue</h1>
        <p className="staff-lead">Remote review of diagnostic and cosmetic evidence before auction authorization.</p>
      </div>
      {message && <p className="staff-alert">{message}</p>}
      <div className="staff-table-wrap">
        <table className="staff-table">
          <thead>
            <tr>
              <th>Device</th>
              <th>Category</th>
              <th>Serial</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {queue.map((d) => (
              <tr key={d.id}>
                <td>
                  <strong>
                    {d.manufacturer} {d.model}
                  </strong>
                </td>
                <td>{d.category}</td>
                <td>{d.serialNumber ?? "—"}</td>
                <td>{d.status}</td>
                <td>
                  <button
                    type="button"
                    className="staff-btn staff-btn--ghost"
                    onClick={() => {
                      setSelected(d);
                      setGrade((d.grade as DeviceGrade) || "A");
                      setMinPrice(d.priceRangeMin ?? "");
                      setMaxPrice(d.priceRangeMax ?? "");
                      setPhysicalRequired(Boolean(d.physicalRequired));
                    }}
                  >
                    Review
                  </button>
                </td>
              </tr>
            ))}
            {queue.length === 0 && (
              <tr>
                <td colSpan={5}>No devices awaiting verification.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <form
          className="staff-form"
          onSubmit={(e) => {
            e.preventDefault();
            void review("AUTHORIZE");
          }}
        >
          <h2 style={{ margin: 0 }}>
            Reviewing: {selected.manufacturer} {selected.model}
          </h2>
          <div className="staff-form__grid">
            <label>
              Assigned grade
              <select value={grade} onChange={(e) => setGrade(e.target.value as DeviceGrade)}>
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
            <label className="staff-form__full" style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <input
                type="checkbox"
                checked={physicalRequired}
                onChange={(e) => setPhysicalRequired(e.target.checked)}
              />
              Require physical QC inspection before settlement
            </label>
          </div>
          <div className="staff-page__actions">
            <button className="staff-btn" type="submit" disabled={busy}>
              Authorize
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
              onClick={() => setSelected(null)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
