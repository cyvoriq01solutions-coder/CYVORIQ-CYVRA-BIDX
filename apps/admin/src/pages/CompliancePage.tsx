import { useState, type FormEvent } from "react";
import type { OrganizationProfile } from "@cyvra/shared";
import { apiFetch, ApiClientError } from "@cyvra/staff-web";

/** Corporate organization GSTIN/PAN compliance review panel. */
export function CompliancePage() {
  const [orgId, setOrgId] = useState("");
  const [org, setOrg] = useState<OrganizationProfile | null>(null);
  const [message, setMessage] = useState<string | null>(null);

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

  async function decide(action: "approve" | "reject") {
    if (!org) return;
    setMessage(null);
    try {
      setOrg(
        await apiFetch<OrganizationProfile>(`/api/v1/corporate/${org.id}/compliance/${action}`, {
          method: "POST",
        }),
      );
      setMessage(`Compliance ${action}d`);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Action failed");
    }
  }

  return (
    <div className="staff-page">
      <div>
        <p className="staff-kicker">Enterprise verification</p>
        <h1>Corporate compliance</h1>
        <p className="staff-lead">Look up an enterprise organization ID to approve or reject GSTIN/PAN verification.</p>
      </div>
      {message && <p className="staff-alert">{message}</p>}
      <form className="staff-form" onSubmit={lookup}>
        <label>
          Organization ID
          <input required value={orgId} onChange={(e) => setOrgId(e.target.value)} placeholder="UUID" />
        </label>
        <div className="staff-page__actions">
          <button className="staff-btn" type="submit">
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
            <button type="button" className="staff-btn" onClick={() => void decide("approve")}>
              Approve compliance
            </button>
            <button
              type="button"
              className="staff-btn staff-btn--danger"
              onClick={() => void decide("reject")}
            >
              Reject compliance
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
