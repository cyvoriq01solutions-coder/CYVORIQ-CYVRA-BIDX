import { useEffect, useState, type FormEvent } from "react";
import type { OrganizationProfile } from "@cyvra/shared";
import { apiFetch, ApiClientError } from "@cyvra/staff-web";

/** Corporate pending compliance queue plus direct Organization ID lookup. */
export function CompliancePage() {
  const [pending, setPending] = useState<OrganizationProfile[]>([]);
  const [orgId, setOrgId] = useState("");
  const [org, setOrg] = useState<OrganizationProfile | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function refreshPending() {
    setPending(await apiFetch<OrganizationProfile[]>("/api/v1/corporate/admin/pending"));
  }

  useEffect(() => {
    void refreshPending().catch((err) =>
      setMessage(err instanceof Error ? err.message : "Failed to load compliance queue"),
    );
  }, []);

  async function lookup(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    try {
      setOrg(await apiFetch<OrganizationProfile>(`/api/v1/corporate/${orgId.trim()}`));
    } catch (err) {
      setOrg(null);
      setMessage(err instanceof ApiClientError ? err.message : "Lookup failed");
    }
  }

  async function decide(targetId: string, action: "approve" | "reject") {
    setMessage(null);
    try {
      const updated = await apiFetch<OrganizationProfile>(
        `/api/v1/corporate/${targetId}/compliance/${action}`,
        { method: "POST" },
      );
      if (org?.id === targetId) setOrg(updated);
      await refreshPending();
      setMessage(`Corporate compliance ${action}d for ${updated.legalName}.`);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Action failed");
    }
  }

  return (
    <div className="staff-page">
      <div>
        <p className="staff-kicker">Enterprise Verification</p>
        <h1>Corporate compliance queue</h1>
        <p className="staff-lead">
          Review pending corporate GSTIN/PAN onboarding requests or look up any organization by ID.
        </p>
      </div>
      {message && <p className="staff-alert">{message}</p>}

      <div tabIndex={0} role="region" aria-label="Pending corporate compliance queue" className="staff-table-wrap">
        <table className="staff-table">
          <thead>
            <tr>
              <th>Legal Entity</th>
              <th>GSTIN</th>
              <th>PAN</th>
              <th>Status</th>
              <th>Decision</th>
            </tr>
          </thead>
          <tbody>
            {pending.map((item) => (
              <tr key={item.id}>
                <td>
                  <strong>{item.legalName}</strong>
                  <div style={{ fontSize: "0.78rem", opacity: 0.75 }}>{item.id}</div>
                </td>
                <td>{item.gstNumber ?? "—"}</td>
                <td>{item.panNumber ?? "—"}</td>
                <td>{item.complianceStatus}</td>
                <td className="staff-page__actions">
                  <button
                    type="button"
                    className="staff-btn"
                    onClick={() => void decide(item.id, "approve")}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    className="staff-btn staff-btn--danger"
                    onClick={() => void decide(item.id, "reject")}
                  >
                    Reject
                  </button>
                </td>
              </tr>
            ))}
            {pending.length === 0 && (
              <tr>
                <td colSpan={5}>No corporate compliance applications awaiting approval.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <form className="staff-form" onSubmit={lookup}>
        <h2 style={{ margin: 0 }}>Direct organization lookup</h2>
        <label>
          Organization ID
          <input required value={orgId} onChange={(e) => setOrgId(e.target.value)} placeholder="UUID" />
        </label>
        <div className="staff-page__actions">
          <button className="staff-btn staff-btn--ghost" type="submit">
            Look up organization
          </button>
        </div>
      </form>

      {org && (
        <section className="staff-form">
          <h2 style={{ margin: 0 }}>{org.legalName}</h2>
          <p className="staff-lead">
            Status: <strong>{org.complianceStatus}</strong> · GSTIN: {org.gstNumber ?? "—"} · PAN:{" "}
            {org.panNumber ?? "—"}
          </p>
          <div className="staff-page__actions">
            <button
              type="button"
              className="staff-btn"
              onClick={() => void decide(org.id, "approve")}
            >
              Approve compliance
            </button>
            <button
              type="button"
              className="staff-btn staff-btn--danger"
              onClick={() => void decide(org.id, "reject")}
            >
              Reject compliance
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
