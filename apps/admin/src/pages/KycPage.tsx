import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { SellerProfile } from "@cyvra/shared";
import { apiFetch, ApiClientError } from "@cyvra/staff-web";
import { formatShortDate } from "../lib/format.js";

interface PendingSellerRow extends SellerProfile {
  updatedAt?: string;
  user?: {
    email: string;
    phone: string | null;
    otpVerified: boolean;
    createdAt: string;
  };
}

/** Individual/seller KYC review queue with custom rejection reasons and full seller details. */
export function KycPage() {
  const [pending, setPending] = useState<PendingSellerRow[]>([]);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function refresh() {
    setPending(await apiFetch<PendingSellerRow[]>("/api/v1/seller/admin/pending"));
  }

  useEffect(() => {
    void refresh().catch((err) => setMessage(err instanceof Error ? err.message : "Load failed"));
  }, []);

  async function decide(seller: PendingSellerRow, action: "approve" | "reject") {
    setBusyId(seller.id);
    setMessage(null);
    try {
      const note = notesById[seller.id]?.trim();
      await apiFetch(`/api/v1/seller/${seller.id}/kyc/${action}`, {
        method: "POST",
        body:
          action === "reject"
            ? JSON.stringify({ notes: note || "Please resubmit valid KYC details." })
            : undefined,
      });
      await refresh();
      setMessage(`Seller KYC ${action}d for ${seller.displayName}.`);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Action failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="staff-page">
      <header className="staff-page__header">
        <div>
          <p className="staff-kicker">Compliance queue</p>
          <h1>Seller KYC queue</h1>
          <p className="staff-lead">
            Approve Individual seller profiles or provide a clear rejection reason for rework.
          </p>
        </div>
        <div className="staff-page__actions">
          <Link className="staff-btn staff-btn--ghost" to="/desk/sellers">
            All sellers directory →
          </Link>
          <button type="button" className="staff-btn" onClick={() => void refresh()}>
            Refresh
          </button>
        </div>
      </header>

      {message && <p className="staff-alert">{message}</p>}

      <div tabIndex={0} role="region" aria-label="Pending seller KYC queue" className="staff-table-wrap">
        <table className="staff-table">
          <thead>
            <tr>
              <th>Seller &amp; Contact</th>
              <th>PAN / Aadhaar</th>
              <th>Bank IFSC &amp; Location</th>
              <th>Submitted</th>
              <th>Rejection Note &amp; Decision</th>
            </tr>
          </thead>
          <tbody>
            {pending.map((s) => (
              <tr key={s.id}>
                <td>
                  <strong>{s.displayName}</strong>
                  {s.businessName && <div className="staff-muted-sm">{s.businessName}</div>}
                  {s.user?.email && <div className="staff-muted-sm">{s.user.email}</div>}
                  {s.user?.phone && <div className="staff-muted-sm">{s.user.phone}</div>}
                </td>
                <td>
                  <div>PAN: {s.panNumber ?? "—"}</div>
                  <div className="staff-muted-sm">
                    Aadhaar: {s.aadhaarLast4 ? `****${s.aadhaarLast4}` : "—"}
                  </div>
                </td>
                <td>
                  <div>IFSC: {s.bankIfsc ?? "—"}</div>
                  <div className="staff-muted-sm">
                    {[s.city, s.state].filter(Boolean).join(", ") || "—"}
                  </div>
                </td>
                <td>
                  <span className="staff-pill staff-pill--hub">{s.kycStatus}</span>
                  <div className="staff-muted-sm">{formatShortDate(s.updatedAt)}</div>
                </td>
                <td>
                  <div style={{ display: "grid", gap: "0.45rem", minWidth: "220px" }}>
                    <input
                      aria-label={`Rejection reason for ${s.displayName}`}
                      placeholder="Optional reject reason…"
                      value={notesById[s.id] ?? ""}
                      onChange={(e) =>
                        setNotesById((prev) => ({ ...prev, [s.id]: e.target.value }))
                      }
                    />
                    <div className="staff-page__actions">
                      <button
                        type="button"
                        className="staff-btn"
                        disabled={busyId === s.id}
                        onClick={() => void decide(s, "approve")}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="staff-btn staff-btn--danger"
                        disabled={busyId === s.id}
                        onClick={() => void decide(s, "reject")}
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                </td>
              </tr>
            ))}
            {pending.length === 0 && (
              <tr>
                <td colSpan={5}>No pending KYC reviews.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
