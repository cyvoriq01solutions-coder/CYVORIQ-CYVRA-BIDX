import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type { Auction, Device, DeviceGrade, OrganizationProfile, SellerProfile } from "@cyvra/shared";
import { apiFetch, ApiClientError } from "../../lib/api.js";

export function AdminDashboard() {
  const [pendingKyc, setPendingKyc] = useState(0);
  const [queue, setQueue] = useState(0);
  const [auctions, setAuctions] = useState(0);

  useEffect(() => {
    void Promise.all([
      apiFetch<SellerProfile[]>("/api/v1/seller/admin/pending").catch(() => []),
      apiFetch<Device[]>("/api/v1/devices/admin/verification-queue").catch(() => []),
      apiFetch<Auction[]>("/api/v1/auctions").catch(() => []),
    ]).then(([kyc, devices, a]) => {
      setPendingKyc(kyc.length);
      setQueue(devices.length);
      setAuctions(a.length);
    });
  }, []);

  return (
    <div className="portal-page">
      <header className="portal-page__header">
        <div>
          <p className="portal-kicker">Admin</p>
          <h1>Operations overview</h1>
          <p className="portal-lead">
            Phase 1: approve Individual KYC, remotely review devices, authorize for auction.
          </p>
        </div>
      </header>
      <div className="portal-metrics">
        <div>
          <p className="portal-stat">{pendingKyc}</p>
          <p>Pending KYC</p>
          <Link to="/admin/kyc">Open queue →</Link>
        </div>
        <div>
          <p className="portal-stat">{queue}</p>
          <p>Device verification</p>
          <Link to="/admin/verification">Review devices →</Link>
        </div>
        <div>
          <p className="portal-stat">{auctions}</p>
          <p>Auctions</p>
          <Link to="/admin/marketplace">Marketplace →</Link>
        </div>
      </div>
    </div>
  );
}

export function AdminKycPage() {
  const [pending, setPending] = useState<SellerProfile[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  async function refresh() {
    setPending(await apiFetch<SellerProfile[]>("/api/v1/seller/admin/pending"));
  }

  useEffect(() => {
    void refresh().catch((err) => setMessage(err instanceof Error ? err.message : "Load failed"));
  }, []);

  async function decide(id: string, action: "approve" | "reject") {
    setMessage(null);
    try {
      await apiFetch(`/api/v1/seller/${id}/kyc/${action}`, {
        method: "POST",
        body: action === "reject" ? JSON.stringify({ notes: "Rejected by admin" }) : undefined,
      });
      await refresh();
      setMessage(`KYC ${action}d.`);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Action failed");
    }
  }

  return (
    <div className="portal-page">
      <h1>Seller KYC queue</h1>
      <p className="portal-lead">Approve Individual / seller profiles before device verification.</p>
      {message && <p className="portal-alert">{message}</p>}
      <div className="portal-table-wrap">
        <table className="portal-table">
          <thead>
            <tr>
              <th>Seller</th>
              <th>PAN / IFSC</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {pending.map((s) => (
              <tr key={s.id}>
                <td>
                  <strong>{s.displayName}</strong>
                  <div className="muted">{s.businessName ?? s.id.slice(0, 8)}</div>
                </td>
                <td>
                  {s.panNumber ?? "—"}
                  <div className="muted">{s.bankIfsc ?? ""}</div>
                </td>
                <td>{s.kycStatus}</td>
                <td className="portal-page__actions">
                  <button
                    type="button"
                    className="portal__btn portal__btn--primary"
                    onClick={() => void decide(s.id, "approve")}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    className="portal__btn portal__btn--ghost"
                    onClick={() => void decide(s.id, "reject")}
                  >
                    Reject
                  </button>
                </td>
              </tr>
            ))}
            {pending.length === 0 && (
              <tr>
                <td colSpan={4}>No pending KYC requests.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminVerificationPage() {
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
    if (selected) {
      const next = list.find((d) => d.id === selected.id) ?? null;
      setSelected(next);
    }
  }

  useEffect(() => {
    void refresh().catch((err) => setMessage(err instanceof Error ? err.message : "Load failed"));
  }, []);

  function openDevice(d: Device) {
    setSelected(d);
    setGrade((d.grade as DeviceGrade) || "A");
    setMinPrice(d.priceRangeMin ?? "");
    setMaxPrice(d.priceRangeMax ?? "");
    setAdminNotes(d.adminNotes ?? "");
    setPhysicalRequired(Boolean(d.physicalRequired));
  }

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
      setMessage(`Decision: ${decision}`);
      if (decision !== "REWORK") setSelected(null);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Review failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="portal-page">
      <h1>Device verification</h1>
      <p className="portal-lead">
        Remote review of media + audit PDF. Authorize with grade and tentative price range (table
        default unless you override).
      </p>
      {message && <p className="portal-alert">{message}</p>}

      <div className="portal-table-wrap">
        <table className="portal-table">
          <thead>
            <tr>
              <th>Device</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {queue.map((d) => (
              <tr key={d.id}>
                <td>
                  <strong>
                    {d.manufacturer} {d.model}
                  </strong>
                  <div className="muted">{d.category}</div>
                </td>
                <td>{d.status}</td>
                <td>
                  <button
                    type="button"
                    className="portal__btn portal__btn--ghost"
                    onClick={() => openDevice(d)}
                  >
                    Review
                  </button>
                </td>
              </tr>
            ))}
            {queue.length === 0 && (
              <tr>
                <td colSpan={3}>Queue empty.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <form
          className="portal-form"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            void review("AUTHORIZE");
          }}
        >
          <h2>
            Review · {selected.manufacturer} {selected.model}
          </h2>
          <p className="portal-lead">
            Evidence count: {selected.evidence?.length ?? "open device API after authorize"}
          </p>
          <div className="portal-form__grid">
            <label>
              Grade
              <select value={grade} onChange={(e) => setGrade(e.target.value as DeviceGrade)}>
                {(["A_PLUS", "A", "B", "C", "SCRAP"] as DeviceGrade[]).map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Price min (optional override)
              <input value={minPrice} onChange={(e) => setMinPrice(e.target.value)} />
            </label>
            <label>
              Price max (optional override)
              <input value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
            </label>
            <label className="portal-form__full">
              Admin notes
              <textarea
                rows={3}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
              />
            </label>
            <label className="auth-form__check">
              <input
                type="checkbox"
                checked={physicalRequired}
                onChange={(e) => setPhysicalRequired(e.target.checked)}
              />
              Flag physical verification (optional)
            </label>
          </div>
          <div className="portal-page__actions">
            <button className="portal__btn portal__btn--primary" type="submit" disabled={busy}>
              Authorize
            </button>
            <button
              type="button"
              className="portal__btn portal__btn--ghost"
              disabled={busy}
              onClick={() => void review("REWORK")}
            >
              Rework
            </button>
            <button
              type="button"
              className="portal__btn portal__btn--ghost"
              disabled={busy}
              onClick={() => void review("REJECT")}
            >
              Reject
            </button>
          </div>
        </form>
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
      <p className="portal-lead">Phase 2 focus — lookup organization by ID if needed now.</p>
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
        <div className="portal-section">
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
