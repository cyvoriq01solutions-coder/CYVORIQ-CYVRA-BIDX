import { useEffect, useState } from "react";
import type { SellerProfile } from "@cyvra/shared";
import { apiFetch, ApiClientError } from "@cyvra/staff-web";

/** Individual/seller KYC review queue for Admin staff. */
export function KycPage() {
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
    <div className="staff-page">
      <div>
        <p className="staff-kicker">Compliance queue</p>
        <h1>Seller KYC queue</h1>
        <p className="staff-lead">Admin approvals for Individual / seller profiles.</p>
      </div>
      {message && <p className="staff-alert">{message}</p>}
      <div className="staff-table-wrap">
        <table className="staff-table">
          <thead>
            <tr>
              <th>Seller</th>
              <th>PAN</th>
              <th>Status</th>
              <th>Decision</th>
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
                <td className="staff-page__actions">
                  <button type="button" className="staff-btn" onClick={() => void decide(s.id, "approve")}>
                    Approve
                  </button>
                  <button
                    type="button"
                    className="staff-btn staff-btn--ghost"
                    onClick={() => void decide(s.id, "reject")}
                  >
                    Reject
                  </button>
                </td>
              </tr>
            ))}
            {pending.length === 0 && (
              <tr>
                <td colSpan={4}>No pending KYC reviews.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
