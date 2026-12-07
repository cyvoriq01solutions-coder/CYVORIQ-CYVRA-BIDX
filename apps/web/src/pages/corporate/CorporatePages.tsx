import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type {
  Auction,
  Device,
  DeviceCategory,
  OrganizationProfile,
} from "@cyvra/shared";
import { DeviceDetailWorkspace } from "../../components/DeviceDetailWorkspace.js";
import { EraseAddonModal, type EraseAddonModalTarget } from "../../components/EraseAddonModal.js";
import { apiFetch, ApiClientError } from "../../lib/api.js";

const VALID_CATEGORIES = new Set<DeviceCategory>([
  "LAPTOP",
  "DESKTOP",
  "MOBILE",
  "TABLET",
  "SERVER",
  "NETWORKING",
  "PERIPHERAL",
]);

function parseCsvAssets(text: string) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const items: Array<{
    category: DeviceCategory;
    manufacturer: string;
    model: string;
    serialNumber?: string;
    conditionNotes?: string;
    accessories?: string;
  }> = [];

  for (let i = 0; i < lines.length; i++) {
    const parts = lines[i]!.split(",").map((p) => p.trim());
    if (i === 0 && parts[0]?.toLowerCase() === "category") continue;
    if (parts.length < 3) continue;
    const rawCat = parts[0]!.toUpperCase() as DeviceCategory;
    if (!VALID_CATEGORIES.has(rawCat)) continue;
    if (!parts[1] || !parts[2]) continue;
    items.push({
      category: rawCat,
      manufacturer: parts[1],
      model: parts[2],
      serialNumber: parts[3] || undefined,
      conditionNotes: parts[4] || undefined,
      accessories: parts[5] || undefined,
    });
  }
  return items;
}

/** Corporate / Enterprise ITAD overview dashboard with compliance status, inventory, and Erase hub. */
export function CorporateDashboard() {
  const [org, setOrg] = useState<OrganizationProfile | null>(null);
  const [devices, setDevices] = useState<Device[]>([]);
  const [auctions, setAuctions] = useState<Auction[]>([]);

  useEffect(() => {
    void apiFetch<OrganizationProfile>("/api/v1/corporate/me")
      .then(setOrg)
      .catch(() => setOrg(null));
    void apiFetch<Device[]>("/api/v1/devices")
      .then(setDevices)
      .catch(() => setDevices([]));
    void apiFetch<Auction[]>("/api/v1/auctions")
      .then(setAuctions)
      .catch(() => setAuctions([]));
  }, []);

  const complianceReady = org?.complianceStatus === "APPROVED";
  const authorized = devices.filter(
    (d) => d.status === "AUTHORIZED" || d.status === "ACTIVE",
  ).length;

  return (
    <div className="portal-page">
      <header className="portal-page__header">
        <div>
          <p className="portal-kicker">Corporate / Enterprise ITAD</p>
          <h1>Enterprise Liquidation Desk</h1>
          <p className="portal-lead">
            Bulk asset intake, GSTIN compliance, CYVRA ERASE fleet sanitization, and verified lot
            liquidation.
          </p>
        </div>
        <div className="portal-page__actions">
          <Link className="portal__btn portal__btn--ghost" to="/corporate/tools">
            CYVRA Erase™ Hub
          </Link>
          <Link className="portal__btn portal__btn--primary" to="/corporate/assets">
            Manage &amp; upload fleet
          </Link>
        </div>
      </header>

      {!complianceReady && (
        <div className="journey-banner">
          <strong>Corporate compliance {org?.complianceStatus ?? "NOT_SUBMITTED"}</strong>
          <span>
            Complete Legal Name &amp; GSTIN/PAN verification in Organization settings to submit
            enterprise assets for auction authorization.
          </span>
          <Link to="/corporate/organization">Open organization →</Link>
        </div>
      )}

      <div className="portal-cards">
        <div className="portal-card">
          <h2>Compliance status</h2>
          <p className="portal-stat">{org?.complianceStatus ?? "NOT_SUBMITTED"}</p>
          <p>{org?.legalName ?? "Create your organization profile"}</p>
          <Link to="/corporate/organization">Organization settings →</Link>
        </div>
        <div className="portal-card">
          <h2>Fleet inventory</h2>
          <p className="portal-stat">{devices.length}</p>
          <p>{authorized} authorized for auction</p>
          <Link to="/corporate/assets">Manage fleet assets →</Link>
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

/** Enterprise legal profile, GSTIN/PAN entry, and compliance submission page. */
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
      setMessage("Compliance package submitted for Admin approval.");
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Submit failed");
    }
  }

  return (
    <div className="portal-page">
      <h1>Organization &amp; GSTIN compliance</h1>
      <p className="portal-lead">Enterprise legal verification before lot submission.</p>
      {message && <p className="portal-alert">{message}</p>}
      <form className="portal-form" onSubmit={save}>
        <div className="portal-form__grid">
          <label>
            Legal entity name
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
        </div>
        {org && (
          <p>
            Compliance status: <strong>{org.complianceStatus}</strong>
          </p>
        )}
        <div className="portal-page__actions">
          <button className="portal__btn portal__btn--primary" type="submit">
            {org ? "Save profile" : "Create organization"}
          </button>
          {org && org.complianceStatus !== "PENDING" && org.complianceStatus !== "APPROVED" && (
            <button
              type="button"
              className="portal__btn portal__btn--ghost"
              onClick={() => void submitCompliance()}
            >
              Submit for compliance approval
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

/** Corporate fleet single + bulk CSV intake with automatic CYVRA ERASE batch protection modal. */
export function CorporateAssetsPage() {
  const navigate = useNavigate();
  const [devices, setDevices] = useState<Device[]>([]);
  const [csvText, setCsvText] = useState("");
  const [modalQueue, setModalQueue] = useState<EraseAddonModalTarget[]>([]);
  const [singleTargetDeviceId, setSingleTargetDeviceId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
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
    setBusy(true);
    try {
      const created = await apiFetch<Device>("/api/v1/devices", {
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
      if (created.applicableAddonProduct) {
        setSingleTargetDeviceId(created.id);
        setModalQueue([{ product: created.applicableAddonProduct, device: created }]);
      } else {
        navigate(`/corporate/assets/${created.id}`);
      }
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  async function importCsv(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    const items = parseCsvAssets(csvText);
    if (items.length === 0) {
      setMessage(
        "No valid rows found. Format: category,manufacturer,model,serialNumber,conditionNotes (e.g. LAPTOP,Lenovo,ThinkPad T14,PF3ABC)",
      );
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch<{
        devices: Device[];
        laptopEligibleIds: string[];
        mobileEligibleIds: string[];
      }>("/api/v1/devices/batch", {
        method: "POST",
        body: JSON.stringify({ devices: items }),
      });
      setCsvText("");
      await refresh();
      const nextQueue: EraseAddonModalTarget[] = [];
      if (res.laptopEligibleIds.length > 0) {
        nextQueue.push({
          product: "CYVRA_ERASE_LAPTOPS",
          batchDeviceIds: res.laptopEligibleIds,
          batchLabel: "Enterprise Laptops / Desktops",
        });
      }
      if (res.mobileEligibleIds.length > 0) {
        nextQueue.push({
          product: "CYVRA_ERASE_MOBILE",
          batchDeviceIds: res.mobileEligibleIds,
          batchLabel: "Enterprise Mobiles / Tablets",
        });
      }
      setSingleTargetDeviceId(null);
      setModalQueue(nextQueue);
      setMessage(`Imported ${res.devices.length} fleet assets.`);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "CSV import failed");
    } finally {
      setBusy(false);
    }
  }

  function advanceModal() {
    const remaining = modalQueue.slice(1);
    setModalQueue(remaining);
    if (remaining.length === 0) {
      void refresh();
      if (singleTargetDeviceId) {
        const targetId = singleTargetDeviceId;
        setSingleTargetDeviceId(null);
        navigate(`/corporate/assets/${targetId}`);
      }
    }
  }

  return (
    <div className="portal-page">
      <header className="portal-page__header">
        <div>
          <p className="portal-kicker">Enterprise Fleet Inventory</p>
          <h1>Corporate asset intake</h1>
          <p className="portal-lead">
            Add single devices or upload bulk CSV manifests. Eligible Laptop and Mobile lots trigger
            automatic CYVRA ERASE Fleet Protection options.
          </p>
        </div>
        <Link className="portal__btn portal__btn--ghost" to="/corporate/tools">
          CYVRA Erase™ Hub
        </Link>
      </header>
      {message && <p className="portal-alert">{message}</p>}

      <form className="portal-form" onSubmit={createDevice}>
        <h2>Add single corporate asset</h2>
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
            Serial / Asset Tag
            <input
              value={form.serialNumber}
              onChange={(e) => setForm((f) => ({ ...f, serialNumber: e.target.value }))}
            />
          </label>
        </div>
        <div>
          <button className="portal__btn portal__btn--primary" type="submit" disabled={busy}>
            Save &amp; choose CYVRA ERASE protection
          </button>
        </div>
      </form>

      <form className="portal-form" onSubmit={importCsv}>
        <h2>Bulk CSV manifest import (up to 100 assets)</h2>
        <p className="muted" style={{ margin: 0 }}>
          Columns: <code>category,manufacturer,model,serialNumber,conditionNotes</code>
        </p>
        <div className="portal-form__grid">
          <label className="portal-form__full">
            Upload .csv file or paste rows below
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                void file.text().then(setCsvText);
              }}
            />
          </label>
          <label className="portal-form__full">
            CSV rows
            <textarea
              rows={4}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder={"LAPTOP,Lenovo,ThinkPad T14,PF3ABC123,Grade A battery OK\nMOBILE,Apple,iPhone 14,IMEI359001,Clean unlocked"}
            />
          </label>
        </div>
        <div>
          <button className="portal__btn portal__btn--ghost" type="submit" disabled={busy}>
            Import CSV &amp; protect fleet
          </button>
        </div>
      </form>

      <div tabIndex={0} role="region" aria-label="Corporate assets inventory" className="portal-table-wrap">
        <table className="portal-table">
          <thead>
            <tr>
              <th>Asset</th>
              <th>Status</th>
              <th>Verification</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {devices.map((d) => (
              <tr key={d.id}>
                <td>
                  <strong>
                    {d.manufacturer} {d.model}
                  </strong>
                  <div className="muted">
                    {d.category}
                    {d.serialNumber ? ` · S/N ${d.serialNumber}` : ""}
                  </div>
                </td>
                <td>
                  <span className={`status-pill status-pill--${d.status.toLowerCase()}`}>
                    {d.status}
                  </span>
                </td>
                <td>
                  <div className="trust-badges">
                    {d.diagnosticVerified && (
                      <span className="trust-badge trust-badge--diag">XCQC Verified</span>
                    )}
                    {d.eraseCertified && (
                      <span className="trust-badge trust-badge--erase">CYVRA Erase™</span>
                    )}
                    {!d.diagnosticVerified && !d.eraseCertified && <span className="muted">Pending</span>}
                  </div>
                </td>
                <td>
                  <Link className="portal__btn portal__btn--primary" to={`/corporate/assets/${d.id}`}>
                    {["DRAFT", "MEDIA_PENDING", "REWORK"].includes(d.status)
                      ? "Evidence & Submit →"
                      : "Inspect asset →"}
                  </Link>
                </td>
              </tr>
            ))}
            {devices.length === 0 && (
              <tr>
                <td colSpan={4}>No corporate fleet assets added yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <EraseAddonModal
        target={modalQueue[0] ?? null}
        onClose={advanceModal}
        onCompleted={advanceModal}
      />
    </div>
  );
}

/** Corporate detail page delegating to shared verification & CYVRA ERASE workspace. */
export function CorporateDeviceDetailPage() {
  const { deviceId } = useParams<{ deviceId: string }>();
  return (
    <DeviceDetailWorkspace
      deviceId={deviceId}
      backTo="/corporate/assets"
      backLabel="Fleet assets"
      marketplaceTo="/corporate/auctions"
      toolsTo="/corporate/tools"
    />
  );
}

/** Enterprise lot publishing and settlement status tracker. */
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
    const [list, all] = await Promise.all([
      apiFetch<Auction[]>("/api/v1/auctions"),
      apiFetch<Device[]>("/api/v1/devices"),
    ]);
    setAuctions(list);
    setDevices(all.filter((d) => d.status === "AUTHORIZED" || d.status === "ACTIVE"));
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
      setMessage("Enterprise auction published to Display Bid.");
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Publish failed");
    }
  }

  return (
    <div className="portal-page">
      <h1>Corporate auction management</h1>
      <p className="portal-lead">Publish Admin-authorized enterprise assets onto the marketplace floor.</p>
      {message && <p className="portal-alert">{message}</p>}

      <form className="portal-form" onSubmit={createAuction}>
        <h2>Publish authorized asset</h2>
        <div className="portal-form__grid">
          <label>
            Authorized Asset
            <select
              required
              value={form.deviceId}
              onChange={(e) => setForm((f) => ({ ...f, deviceId: e.target.value }))}
            >
              <option value="">Select authorized asset</option>
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.manufacturer} {d.model} {d.grade ? `(Grade ${d.grade})` : ""}
                </option>
              ))}
            </select>
          </label>
          <label>
            Reserve (INR)
            <input
              value={form.reservePrice}
              onChange={(e) => setForm((f) => ({ ...f, reservePrice: e.target.value }))}
            />
          </label>
          <label>
            Bid increment (INR)
            <input
              value={form.bidIncrement}
              onChange={(e) => setForm((f) => ({ ...f, bidIncrement: e.target.value }))}
            />
          </label>
          <label>
            Duration (hours)
            <input
              value={form.hours}
              onChange={(e) => setForm((f) => ({ ...f, hours: e.target.value }))}
            />
          </label>
        </div>
        <div>
          <button className="portal__btn portal__btn--primary" type="submit">
            Publish lot
          </button>
        </div>
      </form>

      <div tabIndex={0} role="region" aria-label="Enterprise auctions" className="portal-table-wrap">
        <table className="portal-table">
          <thead>
            <tr>
              <th>Lot ID</th>
              <th>Status</th>
              <th>Reserve / Highest</th>
              <th>Settlement</th>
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
                <td>
                  ₹{a.reservePrice} / {a.currentHighestBid ? `₹${a.currentHighestBid}` : "No bids"}
                </td>
                <td>
                  {a.settlementStatus ?? "PENDING"}
                  {a.sellerPayoutInr ? ` (Net ₹${a.sellerPayoutInr})` : ""}
                </td>
                <td>{new Date(a.endTime).toLocaleString()}</td>
              </tr>
            ))}
            {auctions.length === 0 && (
              <tr>
                <td colSpan={5}>No corporate auctions yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
