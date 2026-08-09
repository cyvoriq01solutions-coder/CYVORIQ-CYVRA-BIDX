import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type { Auction, Device, OrganizationProfile } from "@cyvra/shared";
import { apiFetch, ApiClientError } from "../../lib/api.js";

export function CorporateDashboard() {
  const [org, setOrg] = useState<OrganizationProfile | null>(null);
  const [devices, setDevices] = useState<Device[]>([]);
  const [auctions, setAuctions] = useState<Auction[]>([]);

  useEffect(() => {
    (async () => {
      try {
        setOrg(await apiFetch<OrganizationProfile>("/api/v1/corporate/me"));
      } catch {
        setOrg(null);
      }
      try {
        setDevices(await apiFetch<Device[]>("/api/v1/devices"));
        setAuctions(await apiFetch<Auction[]>("/api/v1/auctions"));
      } catch {
        /* ignore */
      }
    })();
  }, []);

  return (
    <div className="portal-page">
      <header className="portal-page__header">
        <div>
          <p className="portal-kicker">Enterprise</p>
          <h1>Asset command center</h1>
          <p className="portal-lead">
            Manage IT asset lifecycle from inventory to value recovery.
          </p>
        </div>
        <Link className="portal__btn portal__btn--primary" to="/corporate/assets">
          Upload assets
        </Link>
      </header>

      <div className="portal-cards">
        <div className="portal-card">
          <h2>Organization</h2>
          <p className="portal-stat">{org ? org.complianceStatus : "Setup"}</p>
          <p>{org?.legalName ?? "Create your organization profile"}</p>
          <Link to="/corporate/organization">Organization settings →</Link>
        </div>
        <div className="portal-card">
          <h2>Asset inventory</h2>
          <p className="portal-stat">{devices.length}</p>
          <p>Devices under your account</p>
          <Link to="/corporate/assets">Manage assets →</Link>
        </div>
        <div className="portal-card">
          <h2>Auction activity</h2>
          <p className="portal-stat">{auctions.filter((a) => a.status === "PUBLISHED").length}</p>
          <p>Live marketplace lots</p>
          <Link to="/corporate/auctions">Auction management →</Link>
        </div>
      </div>
    </div>
  );
}

export function CorporateOrgPage() {
  const [org, setOrg] = useState<OrganizationProfile | null>(null);
  const [legalName, setLegalName] = useState("");
  const [gstNumber, setGstNumber] = useState("");
  const [panNumber, setPanNumber] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const me = await apiFetch<OrganizationProfile>("/api/v1/corporate/me");
        setOrg(me);
        setLegalName(me.legalName);
        setGstNumber(me.gstNumber ?? "");
        setPanNumber(me.panNumber ?? "");
      } catch {
        setOrg(null);
      }
    })();
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    try {
      if (!org) {
        const created = await apiFetch<OrganizationProfile>("/api/v1/corporate", {
          method: "POST",
          body: JSON.stringify({
            legalName,
            gstNumber: gstNumber || undefined,
            panNumber: panNumber || undefined,
          }),
        });
        setOrg(created);
        setMessage("Organization created.");
      } else {
        const updated = await apiFetch<OrganizationProfile>("/api/v1/corporate/me", {
          method: "PATCH",
          body: JSON.stringify({
            legalName,
            gstNumber: gstNumber || undefined,
            panNumber: panNumber || undefined,
          }),
        });
        setOrg(updated);
        setMessage("Organization updated.");
      }
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Save failed");
    }
  }

  async function submitCompliance() {
    setMessage(null);
    try {
      const updated = await apiFetch<OrganizationProfile>(
        "/api/v1/corporate/me/compliance/submit",
        { method: "POST" },
      );
      setOrg(updated);
      setMessage("Compliance package submitted.");
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Submit failed");
    }
  }

  return (
    <div className="portal-page">
      <h1>Organization</h1>
      <p className="portal-lead">Enterprise account and compliance status.</p>
      {message && <p className="portal-alert">{message}</p>}
      <form className="portal-form" onSubmit={save}>
        <label>
          Legal name
          <input required value={legalName} onChange={(e) => setLegalName(e.target.value)} />
        </label>
        <label>
          GST number
          <input value={gstNumber} onChange={(e) => setGstNumber(e.target.value)} />
        </label>
        <label>
          PAN number
          <input value={panNumber} onChange={(e) => setPanNumber(e.target.value)} />
        </label>
        {org && (
          <p>
            Compliance: <strong>{org.complianceStatus}</strong>
          </p>
        )}
        <div className="portal-page__actions">
          <button className="portal__btn portal__btn--primary" type="submit">
            {org ? "Save" : "Create organization"}
          </button>
          {org && org.complianceStatus !== "PENDING" && (
            <button
              type="button"
              className="portal__btn portal__btn--ghost"
              onClick={() => void submitCompliance()}
            >
              Submit compliance
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

export function CorporateAssetsPage() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState({
    category: "LAPTOP",
    manufacturer: "",
    model: "",
    serialNumber: "",
    conditionNotes: "",
  });

  async function refresh() {
    setDevices(await apiFetch<Device[]>("/api/v1/devices"));
  }

  useEffect(() => {
    void refresh().catch((err) => setMessage(err instanceof Error ? err.message : "Load failed"));
  }, []);

  async function createDevice(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    try {
      await apiFetch("/api/v1/devices", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          serialNumber: form.serialNumber || undefined,
          conditionNotes: form.conditionNotes || undefined,
        }),
      });
      setForm({
        category: "LAPTOP",
        manufacturer: "",
        model: "",
        serialNumber: "",
        conditionNotes: "",
      });
      await refresh();
      setMessage("Asset added to inventory (draft).");
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Create failed");
    }
  }

  async function activate(id: string) {
    try {
      await apiFetch(`/api/v1/devices/${id}/activate`, { method: "POST" });
      await refresh();
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Activate failed");
    }
  }

  return (
    <div className="portal-page">
      <h1>Asset inventory</h1>
      <p className="portal-lead">Single-asset upload now. Bulk Excel/CSV comes next.</p>
      {message && <p className="portal-alert">{message}</p>}
      <form className="portal-form" onSubmit={createDevice}>
        <div className="portal-form__grid">
          <label>
            Category
            <select
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
            >
              {["LAPTOP", "DESKTOP", "MOBILE", "TABLET", "SERVER", "NETWORKING", "PERIPHERAL"].map(
                (c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ),
              )}
            </select>
          </label>
          <label>
            Brand
            <input
              required
              value={form.manufacturer}
              onChange={(e) => setForm((f) => ({ ...f, manufacturer: e.target.value }))}
            />
          </label>
          <label>
            Model
            <input
              required
              value={form.model}
              onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
            />
          </label>
          <label>
            Serial
            <input
              value={form.serialNumber}
              onChange={(e) => setForm((f) => ({ ...f, serialNumber: e.target.value }))}
            />
          </label>
        </div>
        <button className="portal__btn portal__btn--primary" type="submit">
          Add asset
        </button>
      </form>
      <div className="portal-table-wrap">
        <table className="portal-table">
          <thead>
            <tr>
              <th>Asset</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {devices.map((d) => (
              <tr key={d.id}>
                <td>
                  {d.manufacturer} {d.model}
                </td>
                <td>{d.status}</td>
                <td>
                  {d.status === "DRAFT" && (
                    <button
                      type="button"
                      className="portal__btn portal__btn--ghost"
                      onClick={() => void activate(d.id)}
                    >
                      Activate
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function CorporateAuctionsPage() {
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState({
    deviceId: "",
    reservePrice: "5000",
    bidIncrement: "250",
    hours: "72",
  });

  async function refresh() {
    setAuctions(await apiFetch<Auction[]>("/api/v1/auctions"));
    const all = await apiFetch<Device[]>("/api/v1/devices");
    setDevices(all.filter((d) => d.status === "ACTIVE"));
  }

  useEffect(() => {
    void refresh().catch((err) => setMessage(err instanceof Error ? err.message : "Load failed"));
  }, []);

  async function createAuction(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    const start = new Date();
    const end = new Date(start.getTime() + Number(form.hours) * 3600_000);
    try {
      const auction = await apiFetch<Auction>("/api/v1/auctions", {
        method: "POST",
        body: JSON.stringify({
          deviceId: form.deviceId,
          reservePrice: form.reservePrice,
          bidIncrement: form.bidIncrement,
          startTime: start.toISOString(),
          endTime: end.toISOString(),
        }),
      });
      await apiFetch(`/api/v1/auctions/${auction.id}/publish`, { method: "POST" });
      await refresh();
      setMessage("Enterprise auction published.");
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Failed");
    }
  }

  return (
    <div className="portal-page">
      <h1>Auction management</h1>
      <p className="portal-lead">Publish verified enterprise lots to the marketplace.</p>
      {message && <p className="portal-alert">{message}</p>}
      <form className="portal-form" onSubmit={createAuction}>
        <div className="portal-form__grid">
          <label>
            Asset
            <select
              required
              value={form.deviceId}
              onChange={(e) => setForm((f) => ({ ...f, deviceId: e.target.value }))}
            >
              <option value="">Select activated asset</option>
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.manufacturer} {d.model}
                </option>
              ))}
            </select>
          </label>
          <label>
            Reserve
            <input
              value={form.reservePrice}
              onChange={(e) => setForm((f) => ({ ...f, reservePrice: e.target.value }))}
            />
          </label>
          <label>
            Increment
            <input
              value={form.bidIncrement}
              onChange={(e) => setForm((f) => ({ ...f, bidIncrement: e.target.value }))}
            />
          </label>
          <label>
            Hours
            <input
              value={form.hours}
              onChange={(e) => setForm((f) => ({ ...f, hours: e.target.value }))}
            />
          </label>
        </div>
        <button className="portal__btn portal__btn--primary" type="submit">
          Publish lot
        </button>
      </form>
      <div className="portal-table-wrap">
        <table className="portal-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Status</th>
              <th>Highest</th>
              <th>Ends</th>
            </tr>
          </thead>
          <tbody>
            {auctions.map((a) => (
              <tr key={a.id}>
                <td>
                  <code>{a.id.slice(0, 8)}</code>
                </td>
                <td>{a.status}</td>
                <td>{a.currentHighestBid ?? "—"}</td>
                <td>{new Date(a.endTime).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
