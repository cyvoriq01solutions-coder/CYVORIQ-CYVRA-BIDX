import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type { Auction, OrganizationProfile, SellerProfile } from "@cyvra/shared";
import { apiFetch, ApiClientError } from "../../lib/api.js";

export function AdminDashboard() {
  const [auctions, setAuctions] = useState<Auction[]>([]);

  useEffect(() => {
    void apiFetch<Auction[]>("/api/v1/auctions")
      .then(setAuctions)
      .catch(() => setAuctions([]));
  }, []);

  return (
    <div className="portal-page">
      <header className="portal-page__header">
        <div>
          <p className="portal-kicker">Admin</p>
          <h1>Operations overview</h1>
          <p className="portal-lead">
            Review seller KYC, enterprise compliance, and marketplace activity.
          </p>
        </div>
      </header>
      <div className="portal-cards">
        <div className="portal-card">
          <h2>Seller KYC</h2>
          <p>Approve or reject seller verification requests.</p>
          <Link to="/admin/kyc">Open KYC queue →</Link>
        </div>
        <div className="portal-card">
          <h2>Enterprise compliance</h2>
          <p>Review organization compliance submissions.</p>
          <Link to="/admin/compliance">Open compliance →</Link>
        </div>
        <div className="portal-card">
          <h2>Marketplace</h2>
          <p className="portal-stat">{auctions.length}</p>
          <p>Published / closed auctions visible to admins</p>
          <Link to="/admin/marketplace">View marketplace →</Link>
        </div>
      </div>
    </div>
  );
}

export function AdminKycPage() {
  const [sellerId, setSellerId] = useState("");
  const [seller, setSeller] = useState<SellerProfile | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function lookup(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    try {
      const data = await apiFetch<SellerProfile>(`/api/v1/seller/${sellerId.trim()}`);
      setSeller(data);
    } catch (err) {
      setSeller(null);
      setMessage(err instanceof ApiClientError ? err.message : "Lookup failed");
    }
  }

  async function decide(action: "approve" | "reject") {
    if (!seller) return;
    setMessage(null);
    try {
      const updated = await apiFetch<SellerProfile>(
        `/api/v1/seller/${seller.id}/kyc/${action}`,
        { method: "POST" },
      );
      setSeller(updated);
      setMessage(`KYC ${action}d.`);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Action failed");
    }
  }

  return (
    <div className="portal-page">
      <h1>Seller KYC</h1>
      <p className="portal-lead">
        Look up a seller by ID (from seller profile) and approve or reject KYC.
      </p>
      {message && <p className="portal-alert">{message}</p>}
      <form className="portal-form" onSubmit={lookup}>
        <label>
          Seller ID
          <input required value={sellerId} onChange={(e) => setSellerId(e.target.value)} />
        </label>
        <button className="portal__btn portal__btn--primary" type="submit">
          Look up
        </button>
      </form>
      {seller && (
        <div className="portal-card">
          <h2>{seller.displayName}</h2>
          <p>Business: {seller.businessName ?? "—"}</p>
          <p>
            KYC: <strong>{seller.kycStatus}</strong>
          </p>
          <div className="portal-page__actions">
            <button
              type="button"
              className="portal__btn portal__btn--primary"
              onClick={() => void decide("approve")}
            >
              Approve
            </button>
            <button
              type="button"
              className="portal__btn portal__btn--ghost"
              onClick={() => void decide("reject")}
            >
              Reject
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminCompliancePage() {
  const [orgId, setOrgId] = useState("");
  const [org, setOrg] = useState<OrganizationProfile | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function lookup(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    try {
      const data = await apiFetch<OrganizationProfile>(`/api/v1/corporate/${orgId.trim()}`);
      setOrg(data);
    } catch (err) {
      setOrg(null);
      setMessage(err instanceof ApiClientError ? err.message : "Lookup failed");
    }
  }

  async function decide(action: "approve" | "reject") {
    if (!org) return;
    setMessage(null);
    try {
      const updated = await apiFetch<OrganizationProfile>(
        `/api/v1/corporate/${org.id}/compliance/${action}`,
        { method: "POST" },
      );
      setOrg(updated);
      setMessage(`Compliance ${action}d.`);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Action failed");
    }
  }

  return (
    <div className="portal-page">
      <h1>Enterprise compliance</h1>
      <p className="portal-lead">Look up an organization by ID and approve or reject compliance.</p>
      {message && <p className="portal-alert">{message}</p>}
      <form className="portal-form" onSubmit={lookup}>
        <label>
          Organization ID
          <input required value={orgId} onChange={(e) => setOrgId(e.target.value)} />
        </label>
        <button className="portal__btn portal__btn--primary" type="submit">
          Look up
        </button>
      </form>
      {org && (
        <div className="portal-card">
          <h2>{org.legalName}</h2>
          <p>GST: {org.gstNumber ?? "—"}</p>
          <p>
            Compliance: <strong>{org.complianceStatus}</strong>
          </p>
          <div className="portal-page__actions">
            <button
              type="button"
              className="portal__btn portal__btn--primary"
              onClick={() => void decide("approve")}
            >
              Approve
            </button>
            <button
              type="button"
              className="portal__btn portal__btn--ghost"
              onClick={() => void decide("reject")}
            >
              Reject
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminMarketplacePage() {
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void apiFetch<Auction[]>("/api/v1/auctions")
      .then(setAuctions)
      .catch((err) => setMessage(err instanceof Error ? err.message : "Load failed"));
  }, []);

  return (
    <div className="portal-page">
      <h1>Marketplace oversight</h1>
      <p className="portal-lead">Published and closed auctions across the platform.</p>
      {message && <p className="portal-alert">{message}</p>}
      <div className="portal-table-wrap">
        <table className="portal-table">
          <thead>
            <tr>
              <th>Auction</th>
              <th>Status</th>
              <th>Reserve</th>
              <th>Highest</th>
              <th>Ends</th>
            </tr>
          </thead>
          <tbody>
            {auctions.map((a) => (
              <tr key={a.id}>
                <td>
                  <code>{a.id}</code>
                </td>
                <td>{a.status}</td>
                <td>₹{a.reservePrice}</td>
                <td>{a.currentHighestBid ? `₹${a.currentHighestBid}` : "—"}</td>
                <td>{new Date(a.endTime).toLocaleString()}</td>
              </tr>
            ))}
            {auctions.length === 0 && (
              <tr>
                <td colSpan={5}>No auctions yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
