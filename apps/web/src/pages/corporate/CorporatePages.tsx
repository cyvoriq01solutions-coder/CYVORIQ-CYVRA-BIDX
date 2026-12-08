import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type {
  Auction,
  Device,
  OrganizationProfile,
} from "@cyvra/shared";
import { BulkDeviceCsvCard, type BatchUploadResult } from "../../components/BulkDeviceCsvCard.js";
import { DeviceDetailWorkspace } from "../../components/DeviceDetailWorkspace.js";
import { EraseAddonModal, type EraseAddonModalTarget } from "../../components/EraseAddonModal.js";
import { apiFetch, ApiClientError } from "../../lib/api.js";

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
            CYVRA Erase™
          </Link>
          <Link className="portal__btn portal__btn--primary" to="/corporate/assets">
            Manage our devices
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
          <h2>Our devices</h2>
          <p className="portal-stat">{devices.length}</p>
          <p>{authorized} authorized for auction</p>
          <Link to="/corporate/assets">Open our devices →</Link>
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

/** Corporate fleet single + Excel-ready bulk CSV intake with automatic CYVRA ERASE batch protection modal. */
export function CorporateAssetsPage() {
  const navigate = useNavigate();
  const [devices, setDevices] = useState<Device[]>([]);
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
    accessories: "",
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
          category: form.category,
          manufacturer: form.manufacturer,
          model: form.model,
          serialNumber: form.serialNumber || undefined,
          conditionNotes: form.conditionNotes || undefined,
          accessories: form.accessories || undefined,
        }),
      });
      setForm({
        category: "LAPTOP",
        manufacturer: "",
        model: "",
        serialNumber: "",
        conditionNotes: "",
        accessories: "",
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

  async function handleBulkUploaded(res: BatchUploadResult) {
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
          <h1>Our devices</h1>
          <p className="portal-lead">
            Add devices individually or download our pre-defined <strong>.csv</strong> template to
            upload bulk fleets from Excel. Eligible Laptop and Mobile lots automatically offer
            CYVRA ERASE protection.
          </p>
        </div>
        <Link className="portal__btn portal__btn--ghost" to="/corporate/tools">
          CYVRA Erase™
        </Link>
      </header>
      {message && <p className="portal-alert">{message}</p>}

      <form className="portal-form" onSubmit={createDevice}>
        <h2>Add a device</h2>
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
            Serial number
            <input
              value={form.serialNumber}
              onChange={(e) => setForm((f) => ({ ...f, serialNumber: e.target.value }))}
            />
          </label>
          <label className="portal-form__full">
            Condition notes
            <textarea
              rows={3}
              value={form.conditionNotes}
              onChange={(e) => setForm((f) => ({ ...f, conditionNotes: e.target.value }))}
            />
          </label>
          <label className="portal-form__full">
            Accessories
            <input
              value={form.accessories}
              onChange={(e) => setForm((f) => ({ ...f, accessories: e.target.value }))}
              placeholder="Charger, box, stylus…"
            />
          </label>
        </div>
        <div>
          <button className="portal__btn portal__btn--primary" type="submit" disabled={busy}>
            Save &amp; continue
          </button>
        </div>
      </form>

      <BulkDeviceCsvCard
        scopeLabel="Our devices"
        templateFileName="cyvra-bidx-our-devices-template.csv"
        onUploaded={handleBulkUploaded}
      />

      <div tabIndex={0} role="region" aria-label="Our corporate devices" className="portal-table-wrap">
        <table className="portal-table">
          <thead>
            <tr>
              <th>Device</th>
              <th>Serial &amp; details</th>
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
                  <div className="muted">{d.category}</div>
                </td>
                <td>
                  <div>{d.serialNumber ? `S/N: ${d.serialNumber}` : "—"}</div>
                  {d.conditionNotes && <div className="muted">{d.conditionNotes}</div>}
                  {d.accessories && <div className="muted">Accessories: {d.accessories}</div>}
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
                      : "Inspect device →"}
                  </Link>
                </td>
              </tr>
            ))}
            {devices.length === 0 && (
              <tr>
                <td colSpan={5}>No corporate devices added yet.</td>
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
      backLabel="Our devices"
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
