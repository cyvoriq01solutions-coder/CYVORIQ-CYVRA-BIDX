import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type {
  Auction,
  Device,
  DeviceEvidence,
  SellerProfile,
  BuyerProfile,
} from "@cyvra/shared";
import { useAuth } from "../../auth/AuthContext.js";
import { apiFetch, ApiClientError } from "../../lib/api.js";

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}

function formatInr(value: string | null | undefined): string {
  if (!value) return "—";
  const n = Number(value);
  if (Number.isNaN(n)) return value;
  return `₹${n.toLocaleString("en-IN")}`;
}

export function HomeDashboard() {
  const { user } = useAuth();
  const [devices, setDevices] = useState<Device[]>([]);
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [seller, setSeller] = useState<SellerProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [deviceList, auctionList] = await Promise.all([
          apiFetch<Device[]>("/api/v1/devices").catch(() => [] as Device[]),
          apiFetch<Auction[]>("/api/v1/auctions").catch(() => [] as Auction[]),
        ]);
        if (cancelled) return;
        setDevices(deviceList);
        setAuctions(auctionList);

        if (user?.role === "SELLER" || user?.role === "INDIVIDUAL") {
          try {
            setSeller(await apiFetch<SellerProfile>("/api/v1/seller/me"));
          } catch {
            setSeller(null);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load dashboard");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.role]);

  const kycReady = seller?.kycStatus === "APPROVED";
  const live = auctions.filter((a) => a.status === "PUBLISHED");
  const awaiting = devices.filter((d) => d.status === "AWAITING_VERIFICATION").length;
  const authorized = devices.filter(
    (d) => d.status === "AUTHORIZED" || d.status === "ACTIVE",
  ).length;

  return (
    <div className="portal-page">
      <header className="portal-page__header">
        <div>
          <p className="portal-kicker">Home · Individual</p>
          <h1>Welcome{user?.email ? `, ${user.email.split("@")[0]}` : ""}</h1>
          <p className="portal-lead">
            Verify → grade → authorize → auction. Complete KYC before submitting a device.
          </p>
        </div>
        <div className="portal-page__actions">
          {!user?.otpVerified && (
            <Link className="portal__btn portal__btn--ghost" to="/app/verify-otp">
              Complete OTP stub
            </Link>
          )}
          <Link className="portal__btn portal__btn--ghost" to="/app/tools">
            Tools hub
          </Link>
          {kycReady ? (
            <>
              <Link className="portal__btn portal__btn--ghost" to="/app/devices">
                Add a device
              </Link>
              <Link className="portal__btn portal__btn--primary" to="/app/devices">
                Upload PDF / photos / video
              </Link>
            </>
          ) : (
            <Link className="portal__btn portal__btn--primary" to="/app/profile">
              Complete KYC
            </Link>
          )}
        </div>
      </header>

      {error && <p className="portal-alert">{error}</p>}

      {!kycReady && (
        <div className="journey-banner">
          <strong>KYC required</strong>
          <span>
            {seller
              ? `Status: ${seller.kycStatus}. Admin must approve before verification submit.`
              : "Create your seller profile and submit KYC to unlock the full journey."}
          </span>
          <Link to="/app/profile">Open profile →</Link>
        </div>
      )}

      <ol className="journey-steps">
        <li className={user?.otpVerified ? "is-done" : ""}>OTP stub</li>
        <li className={kycReady ? "is-done" : ""}>KYC approved</li>
        <li className={devices.length > 0 ? "is-done" : ""}>Add device</li>
        <li>Upload audit PDF + media</li>
        <li className={awaiting > 0 || authorized > 0 ? "is-done" : ""}>Admin review</li>
        <li className={authorized > 0 ? "is-done" : ""}>Authorize &amp; auction</li>
      </ol>

      <div className="portal-metrics">
        <div>
          <p className="portal-stat">{devices.length}</p>
          <p>Devices</p>
        </div>
        <div>
          <p className="portal-stat">{awaiting}</p>
          <p>Awaiting review</p>
        </div>
        <div>
          <p className="portal-stat">{authorized}</p>
          <p>Authorized</p>
        </div>
        <div>
          <p className="portal-stat">{live.length}</p>
          <p>Live auctions</p>
        </div>
      </div>
    </div>
  );
}

export function HomeDevicesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [devices, setDevices] = useState<Device[]>([]);
  const [seller, setSeller] = useState<SellerProfile | null>(null);
  const [message, setMessage] = useState<string | null>(null);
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
    if (user?.role === "INDIVIDUAL" || user?.role === "SELLER") {
      void apiFetch<SellerProfile>("/api/v1/seller/me")
        .then(setSeller)
        .catch(() => setSeller(null));
    }
  }, [user?.role]);

  if (user?.role === "BUYER") {
    return (
      <div className="portal-page">
        <h1>My devices</h1>
        <p className="portal-lead">
          Buyer-only accounts purchase through the marketplace. Individual accounts list devices
          here.
        </p>
        <Link to="/app/marketplace">Open marketplace →</Link>
      </div>
    );
  }

  async function createDevice(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    try {
      const device = await apiFetch<Device>("/api/v1/devices", {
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
      navigate(`/app/devices/${device.id}`);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Could not create device");
    }
  }

  return (
    <div className="portal-page">
      <header className="portal-page__header">
        <div>
          <h1>My devices</h1>
          <p className="portal-lead">
            Add a device, then open it to upload <strong>audit PDF</strong>, <strong>photos</strong>,
            and optional <strong>video URL</strong> before submitting for verification.
            {seller && seller.kycStatus !== "APPROVED"
              ? ` KYC is ${seller.kycStatus} — submit needs approval.`
              : ""}
          </p>
        </div>
        <Link className="portal__btn portal__btn--ghost" to="/app/tools">
          Tools hub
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
        <button className="portal__btn portal__btn--primary" type="submit">
          Save &amp; continue
        </button>
      </form>

      <div className="portal-table-wrap">
        <table className="portal-table">
          <thead>
            <tr>
              <th>Device</th>
              <th>Status</th>
              <th>Grade / range</th>
              <th />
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
                  <span className={`status-pill status-pill--${d.status.toLowerCase()}`}>
                    {d.status}
                  </span>
                </td>
                <td>
                  {d.grade ? (
                    <>
                      {d.grade}
                      <div className="muted">
                        {formatInr(d.priceRangeMin)} – {formatInr(d.priceRangeMax)}
                      </div>
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td>
                  <Link className="portal__btn portal__btn--primary" to={`/app/devices/${d.id}`}>
                    {["DRAFT", "MEDIA_PENDING", "REWORK"].includes(d.status)
                      ? "Upload evidence →"
                      : "Open device →"}
                  </Link>
                </td>
              </tr>
            ))}
            {devices.length === 0 && (
              <tr>
                <td colSpan={4}>No devices yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function HomeDeviceDetailPage() {
  const { deviceId } = useParams<{ deviceId: string }>();
  const [device, setDevice] = useState<Device | null>(null);
  const [evidence, setEvidence] = useState<DeviceEvidence[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [videoUrl, setVideoUrl] = useState("");

  async function refresh() {
    if (!deviceId) return;
    const [d, e] = await Promise.all([
      apiFetch<Device>(`/api/v1/devices/${deviceId}`),
      apiFetch<DeviceEvidence[]>(`/api/v1/devices/${deviceId}/evidence`).catch(
        () => [] as DeviceEvidence[],
      ),
    ]);
    setDevice(d);
    setEvidence(e);
  }

  useEffect(() => {
    void refresh().catch((err) => setMessage(err instanceof Error ? err.message : "Load failed"));
  }, [deviceId]);

  async function uploadFile(type: "AUDIT_PDF" | "IMAGE", file: File | null) {
    if (!deviceId || !file) return;
    setBusy(true);
    setMessage(null);
    try {
      const dataBase64 = await fileToBase64(file);
      await apiFetch(`/api/v1/devices/${deviceId}/evidence`, {
        method: "POST",
        body: JSON.stringify({
          type,
          fileName: file.name,
          contentType: file.type || (type === "AUDIT_PDF" ? "application/pdf" : "image/jpeg"),
          dataBase64,
          label: type === "AUDIT_PDF" ? "Audit report" : "Device photo",
        }),
      });
      await refresh();
      setMessage(`${type === "AUDIT_PDF" ? "Audit PDF" : "Image"} uploaded.`);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function addVideo(e: FormEvent) {
    e.preventDefault();
    if (!deviceId || !videoUrl.trim()) return;
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch(`/api/v1/devices/${deviceId}/evidence`, {
        method: "POST",
        body: JSON.stringify({
          type: "VIDEO",
          fileName: "device-walkthrough.mp4",
          contentType: "video/mp4",
          url: videoUrl.trim(),
          label: "Video reference",
        }),
      });
      setVideoUrl("");
      await refresh();
      setMessage("Video reference saved.");
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Could not save video URL");
    } finally {
      setBusy(false);
    }
  }

  async function submitVerification() {
    if (!deviceId) return;
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch(`/api/v1/devices/${deviceId}/submit-verification`, { method: "POST" });
      await refresh();
      setMessage("Submitted for admin remote review.");
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Submit failed");
    } finally {
      setBusy(false);
    }
  }

  if (!device) {
    return (
      <div className="portal-page">
        <p className="portal-lead">{message ?? "Loading device…"}</p>
        <Link to="/app/devices">← Back</Link>
      </div>
    );
  }

  const hasPdf = evidence.some((e) => e.type === "AUDIT_PDF");
  const hasImage = evidence.some((e) => e.type === "IMAGE");
  const canSubmit =
    ["DRAFT", "MEDIA_PENDING", "REWORK"].includes(device.status) && hasPdf && hasImage;

  return (
    <div className="portal-page">
      <header className="portal-page__header">
        <div>
          <p className="portal-kicker">
            <Link to="/app/devices">Devices</Link> · {device.status}
          </p>
          <h1>
            {device.manufacturer} {device.model}
          </h1>
          <p className="portal-lead">
            {device.category}
            {device.serialNumber ? ` · S/N ${device.serialNumber}` : ""}
          </p>
        </div>
      </header>

      {message && <p className="portal-alert">{message}</p>}

      {(device.grade || device.priceRangeMin) && (
        <div className="journey-banner journey-banner--success">
          <strong>Grade {device.grade ?? "—"}</strong>
          <span>
            Tentative range {formatInr(device.priceRangeMin)} – {formatInr(device.priceRangeMax)}
            {device.priceRangeOverridden ? " (admin override)" : ""}
          </span>
          {(device.status === "AUTHORIZED" || device.status === "ACTIVE") && (
            <Link to="/app/marketplace">List for auction →</Link>
          )}
        </div>
      )}

      {device.adminNotes && (
        <p className="portal-lead">
          Admin notes: {device.adminNotes}
          {device.physicalRequired ? " · Physical verification flagged" : ""}
        </p>
      )}

      <section className="portal-section">
        <h2>1. Tools (placeholders)</h2>
        <p className="portal-lead">
          CYVRA Erase™ / XCQC™ downloads are coming soon. Use your certified wipe workflow, then
          upload the audit PDF below.
        </p>
        <Link to="/app/tools">Open tools hub →</Link>
      </section>

      <section className="portal-section">
        <h2>2. Upload evidence</h2>
        <div className="portal-form__grid">
          <label>
            Audit PDF (required)
            <input
              type="file"
              accept="application/pdf,.pdf"
              disabled={busy}
              onChange={(e) => void uploadFile("AUDIT_PDF", e.target.files?.[0] ?? null)}
            />
          </label>
          <label>
            Device photo (required)
            <input
              type="file"
              accept="image/*"
              disabled={busy}
              onChange={(e) => void uploadFile("IMAGE", e.target.files?.[0] ?? null)}
            />
          </label>
        </div>
        <form className="portal-form" onSubmit={addVideo}>
          <label>
            Video reference URL (optional)
            <input
              type="url"
              placeholder="https://…"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
            />
          </label>
          <button className="portal__btn portal__btn--ghost" type="submit" disabled={busy}>
            Save video URL
          </button>
        </form>

        <ul className="evidence-list">
          {evidence.map((ev) => (
            <li key={ev.id}>
              <strong>{ev.type}</strong> — {ev.fileName}
              {ev.label ? ` (${ev.label})` : ""}
            </li>
          ))}
          {evidence.length === 0 && <li>No evidence uploaded yet.</li>}
        </ul>
      </section>

      <section className="portal-section">
        <h2>3. Submit for remote verification</h2>
        <p className="portal-lead">
          Requires approved KYC, one audit PDF, and at least one photo. Admin grades remotely and
          may set a physical-verification flag.
        </p>
        <button
          type="button"
          className="portal__btn portal__btn--primary"
          disabled={!canSubmit || busy}
          onClick={() => void submitVerification()}
        >
          {device.status === "AWAITING_VERIFICATION"
            ? "Already awaiting review"
            : "Submit for verification"}
        </button>
      </section>
    </div>
  );
}

export function HomeMarketplacePage() {
  const { user } = useAuth();
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [bidAmount, setBidAmount] = useState<Record<string, string>>({});
  const [newAuction, setNewAuction] = useState({
    deviceId: "",
    reservePrice: "1000",
    bidIncrement: "100",
    hours: "48",
  });

  async function refresh() {
    const [a, d] = await Promise.all([
      apiFetch<Auction[]>("/api/v1/auctions"),
      user?.role === "SELLER" || user?.role === "INDIVIDUAL" || user?.role === "CORPORATE"
        ? apiFetch<Device[]>("/api/v1/devices")
        : Promise.resolve([] as Device[]),
    ]);
    setAuctions(a);
    setDevices(d.filter((x) => x.status === "ACTIVE" || x.status === "AUTHORIZED"));
  }

  useEffect(() => {
    void refresh().catch((err) => setMessage(err instanceof Error ? err.message : "Load failed"));
  }, [user?.role]);

  async function placeBid(auctionId: string) {
    setMessage(null);
    try {
      await apiFetch(`/api/v1/auctions/${auctionId}/bids`, {
        method: "POST",
        body: JSON.stringify({ amount: bidAmount[auctionId] }),
      });
      await refresh();
      setMessage("Bid submitted.");
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Bid failed");
    }
  }

  async function createAuction(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    const start = new Date();
    const end = new Date(start.getTime() + Number(newAuction.hours) * 3600_000);
    try {
      const auction = await apiFetch<Auction>("/api/v1/auctions", {
        method: "POST",
        body: JSON.stringify({
          deviceId: newAuction.deviceId,
          reservePrice: newAuction.reservePrice,
          bidIncrement: newAuction.bidIncrement,
          startTime: start.toISOString(),
          endTime: end.toISOString(),
        }),
      });
      await apiFetch(`/api/v1/auctions/${auction.id}/publish`, { method: "POST" });
      await refresh();
      setMessage("Auction created and published.");
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Could not create auction");
    }
  }

  const canSell = user?.role === "SELLER" || user?.role === "INDIVIDUAL" || user?.role === "CORPORATE";
  const canBid = user?.role === "BUYER" || user?.role === "INDIVIDUAL";

  return (
    <div className="portal-page">
      <header className="portal-page__header">
        <div>
          <h1>Marketplace</h1>
          <p className="portal-lead">List authorized devices or place bids as an Individual.</p>
        </div>
      </header>
      {message && <p className="portal-alert">{message}</p>}

      {canSell && (
        <form className="portal-form" onSubmit={createAuction}>
          <h2>List an authorized device</h2>
          <div className="portal-form__grid">
            <label>
              Device
              <select
                required
                value={newAuction.deviceId}
                onChange={(e) => setNewAuction((f) => ({ ...f, deviceId: e.target.value }))}
              >
                <option value="">Select device</option>
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.manufacturer} {d.model} ({d.status}
                    {d.grade ? ` · ${d.grade}` : ""})
                  </option>
                ))}
              </select>
            </label>
            <label>
              Reserve price (INR)
              <input
                required
                value={newAuction.reservePrice}
                onChange={(e) => setNewAuction((f) => ({ ...f, reservePrice: e.target.value }))}
              />
            </label>
            <label>
              Bid increment
              <input
                required
                value={newAuction.bidIncrement}
                onChange={(e) => setNewAuction((f) => ({ ...f, bidIncrement: e.target.value }))}
              />
            </label>
            <label>
              Duration (hours)
              <input
                required
                value={newAuction.hours}
                onChange={(e) => setNewAuction((f) => ({ ...f, hours: e.target.value }))}
              />
            </label>
          </div>
          <button className="portal__btn portal__btn--primary" type="submit">
            Publish auction
          </button>
        </form>
      )}

      <div className="portal-table-wrap">
        <table className="portal-table">
          <thead>
            <tr>
              <th>Auction</th>
              <th>Status</th>
              <th>Highest bid</th>
              <th>Ends</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {auctions.map((a) => (
              <tr key={a.id}>
                <td>
                  <code>{a.id.slice(0, 8)}</code>
                  <div className="muted">Reserve ₹{a.reservePrice}</div>
                </td>
                <td>{a.status}</td>
                <td>{a.currentHighestBid ? `₹${a.currentHighestBid}` : "—"}</td>
                <td>{new Date(a.endTime).toLocaleString()}</td>
                <td>
                  {canBid && a.status === "PUBLISHED" && (
                    <div className="inline-bid">
                      <input
                        placeholder="Bid amount"
                        value={bidAmount[a.id] ?? ""}
                        onChange={(e) =>
                          setBidAmount((m) => ({ ...m, [a.id]: e.target.value }))
                        }
                      />
                      <button
                        type="button"
                        className="portal__btn portal__btn--primary"
                        onClick={() => void placeBid(a.id)}
                      >
                        Bid
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {auctions.length === 0 && (
              <tr>
                <td colSpan={5}>No published auctions yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function HomeProfilePage() {
  const { user } = useAuth();
  const [displayName, setDisplayName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [panNumber, setPanNumber] = useState("");
  const [bankIfsc, setBankIfsc] = useState("");
  const [bankAccount, setBankAccount] = useState("");
  const [aadhaarLast4, setAadhaarLast4] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [profile, setProfile] = useState<SellerProfile | BuyerProfile | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const isSellerSide = user?.role !== "BUYER";
  const base = isSellerSide ? "/api/v1/seller" : "/api/v1/buyer";

  useEffect(() => {
    (async () => {
      try {
        const me = await apiFetch<SellerProfile | BuyerProfile>(`${base}/me`);
        setProfile(me);
        setDisplayName(me.displayName);
        setBusinessName(me.businessName ?? "");
        if ("panNumber" in me) setPanNumber((me as SellerProfile).panNumber ?? "");
        if ("bankIfsc" in me) setBankIfsc((me as SellerProfile).bankIfsc ?? "");
        if ("bankAccount" in me) setBankAccount((me as SellerProfile).bankAccount ?? "");
        if ("aadhaarLast4" in me) setAadhaarLast4((me as SellerProfile).aadhaarLast4 ?? "");
        setAddressLine(me.addressLine ?? "");
        setCity(me.city ?? "");
        setState(me.state ?? "");
        setPostalCode(me.postalCode ?? "");
      } catch {
        setProfile(null);
      }
    })();
  }, [base]);

  function sellerPayload() {
    return {
      displayName,
      businessName: businessName || undefined,
      panNumber: panNumber || undefined,
      bankIfsc: bankIfsc || undefined,
      bankAccount: bankAccount || undefined,
      aadhaarLast4: aadhaarLast4 || undefined,
      addressLine: addressLine || undefined,
      city: city || undefined,
      state: state || undefined,
      postalCode: postalCode || undefined,
      country: "IN",
    };
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    try {
      if (!profile) {
        const created = await apiFetch<SellerProfile | BuyerProfile>(base, {
          method: "POST",
          body: JSON.stringify(
            isSellerSide
              ? sellerPayload()
              : { displayName, businessName: businessName || undefined },
          ),
        });
        setProfile(created);
        setMessage("Profile created.");
      } else {
        const updated = await apiFetch<SellerProfile | BuyerProfile>(`${base}/me`, {
          method: "PATCH",
          body: JSON.stringify(
            isSellerSide
              ? sellerPayload()
              : { displayName, businessName: businessName || undefined },
          ),
        });
        setProfile(updated);
        setMessage("Profile updated.");
      }
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Save failed");
    }
  }

  async function submitKyc() {
    setMessage(null);
    try {
      const updated = await apiFetch<SellerProfile>("/api/v1/seller/me/kyc/submit", {
        method: "POST",
      });
      setProfile(updated);
      setMessage("KYC submitted for admin review.");
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "KYC submit failed");
    }
  }

  return (
    <div className="portal-page">
      <h1>Profile &amp; KYC</h1>
      <p className="portal-lead">
        Account: {user?.email} · Role: {user?.role}
        {user?.otpVerified ? " · OTP stub verified" : " · OTP stub pending"}
      </p>
      {message && <p className="portal-alert">{message}</p>}
      <form className="portal-form" onSubmit={save}>
        <div className="portal-form__grid">
          <label>
            Display name
            <input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </label>
          <label>
            Business name (optional)
            <input value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
          </label>
          {isSellerSide && (
            <>
              <label>
                PAN
                <input value={panNumber} onChange={(e) => setPanNumber(e.target.value)} />
              </label>
              <label>
                Aadhaar last 4
                <input
                  maxLength={4}
                  value={aadhaarLast4}
                  onChange={(e) => setAadhaarLast4(e.target.value)}
                />
              </label>
              <label>
                Bank account
                <input value={bankAccount} onChange={(e) => setBankAccount(e.target.value)} />
              </label>
              <label>
                Bank IFSC
                <input value={bankIfsc} onChange={(e) => setBankIfsc(e.target.value)} />
              </label>
              <label className="portal-form__full">
                Address
                <input value={addressLine} onChange={(e) => setAddressLine(e.target.value)} />
              </label>
              <label>
                City
                <input value={city} onChange={(e) => setCity(e.target.value)} />
              </label>
              <label>
                State
                <input value={state} onChange={(e) => setState(e.target.value)} />
              </label>
              <label>
                PIN
                <input value={postalCode} onChange={(e) => setPostalCode(e.target.value)} />
              </label>
            </>
          )}
        </div>
        {isSellerSide && profile && "kycStatus" in profile && (
          <p>
            KYC status: <strong>{profile.kycStatus}</strong>
          </p>
        )}
        <div className="portal-page__actions">
          <button className="portal__btn portal__btn--primary" type="submit">
            {profile ? "Save changes" : "Create profile"}
          </button>
          {isSellerSide && profile && "kycStatus" in profile && profile.kycStatus !== "PENDING" && (
            <button
              type="button"
              className="portal__btn portal__btn--ghost"
              onClick={() => void submitKyc()}
            >
              Submit KYC
            </button>
          )}
          {!user?.otpVerified && (
            <Link className="portal__btn portal__btn--ghost" to="/app/verify-otp">
              OTP stub
            </Link>
          )}
        </div>
      </form>
    </div>
  );
}
