import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type {
  Auction,
  Device,
  SellerProfile,
  BuyerProfile,
  WalletDetail,
} from "@cyvra/shared";
import { useAuth } from "../../auth/AuthContext.js";
import { apiFetch, ApiClientError } from "../../lib/api.js";
import { DeviceDetailWorkspace } from "../../components/DeviceDetailWorkspace.js";
import { BulkDeviceCsvCard, type BatchUploadResult } from "../../components/BulkDeviceCsvCard.js";
import { BuyerDeviceBoard } from "../../components/BuyerDeviceBoard.js";
import { EraseAddonModal, type EraseAddonModalTarget } from "../../components/EraseAddonModal.js";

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

  const isBuyerOnly = user?.role === "BUYER";
  const kycReady = isBuyerOnly || seller?.kycStatus === "APPROVED";
  const live = auctions.filter((a) => a.status === "PUBLISHED");
  const awaiting = devices.filter((d) => d.status === "AWAITING_VERIFICATION").length;
  const authorized = devices.filter(
    (d) => d.status === "AUTHORIZED" || d.status === "ACTIVE",
  ).length;

  return (
    <div className="portal-page">
      <header className="portal-page__header">
        <div>
          <p className="portal-kicker">{isBuyerOnly ? "Home · Verified Buyer" : "Home · Individual"}</p>
          <h1>Welcome{user?.email ? `, ${user.email.split("@")[0]}` : ""}</h1>
          <p className="portal-lead">
            {isBuyerOnly
              ? "Browse verified hardware, fund your pre-escrow wallet, and place atomic bids."
              : "Verify → protect with CYVRA ERASE → authorize → auction. Complete KYC before submitting a device."}
          </p>
        </div>
        <div className="portal-page__actions">
          {!user?.otpVerified && (
            <Link className="portal__btn portal__btn--ghost" to="/verify-email">
              Verify email OTP
            </Link>
          )}
          {!isBuyerOnly && (
            <Link className="portal__btn portal__btn--ghost" to="/app/tools">
              CYVRA Erase™
            </Link>
          )}
          {isBuyerOnly ? (
            <>
              <Link className="portal__btn portal__btn--ghost" to="/app/wallet">
                Check wallet &amp; holds
              </Link>
              <Link className="portal__btn portal__btn--primary" to="/app/marketplace">
                Explore marketplace →
              </Link>
            </>
          ) : kycReady ? (
            <>
              <Link className="portal__btn portal__btn--ghost" to="/app/devices">
                Add a device
              </Link>
              <Link className="portal__btn portal__btn--primary" to="/app/devices">
                Upload PDF / photos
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

      {!isBuyerOnly && !kycReady && (
        <div className="journey-banner">
          <strong>KYC required</strong>
          <span>
            {seller
              ? `Status: ${seller.kycStatus}. Admin must approve before verification submit.`
              : "Create your seller profile and submit KYC to unlock device submission."}
          </span>
          <Link to="/app/profile">Open profile →</Link>
        </div>
      )}

      {!isBuyerOnly && (
        <ol className="journey-steps">
          <li className={user?.otpVerified ? "is-done" : ""}>Email OTP</li>
          <li className={kycReady ? "is-done" : ""}>KYC approved</li>
          <li className={devices.length > 0 ? "is-done" : ""}>Add device &amp; Erase add-on</li>
          <li className={awaiting > 0 || authorized > 0 ? "is-done" : ""}>Admin review</li>
          <li className={authorized > 0 ? "is-done" : ""}>Authorize &amp; auction</li>
        </ol>
      )}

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
  const [modalQueue, setModalQueue] = useState<EraseAddonModalTarget[]>([]);
  const [pendingDeviceId, setPendingDeviceId] = useState<string | null>(null);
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
        <header className="portal-page__header">
          <div>
            <p className="portal-kicker">Verified Buyer Catalog</p>
            <h1>Seller listed devices</h1>
            <p className="portal-lead">
              Browse devices uploaded by registered Individual and Corporate sellers with verified
              customer details, condition notes, accessories, and live bidding.
            </p>
          </div>
          <Link className="portal__btn portal__btn--primary" to="/app/marketplace">
            Open live auctions →
          </Link>
        </header>
        <BuyerDeviceBoard canBid />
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
      if (device.applicableAddonProduct) {
        setPendingDeviceId(device.id);
        setModalQueue([{ product: device.applicableAddonProduct, device }]);
      } else {
        navigate(`/app/devices/${device.id}`);
      }
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Could not create device");
    }
  }

  async function handleBulkUploaded(res: BatchUploadResult) {
    await refresh();
    const nextQueue: EraseAddonModalTarget[] = [];
    if (res.laptopEligibleIds.length > 0) {
      nextQueue.push({
        product: "CYVRA_ERASE_LAPTOPS",
        batchDeviceIds: res.laptopEligibleIds,
        batchLabel: "My Laptops / Desktops",
      });
    }
    if (res.mobileEligibleIds.length > 0) {
      nextQueue.push({
        product: "CYVRA_ERASE_MOBILE",
        batchDeviceIds: res.mobileEligibleIds,
        batchLabel: "My Mobiles / Tablets",
      });
    }
    setPendingDeviceId(null);
    setModalQueue(nextQueue);
  }

  function advanceModal() {
    const remaining = modalQueue.slice(1);
    setModalQueue(remaining);
    if (remaining.length === 0) {
      void refresh();
      if (pendingDeviceId) {
        const targetId = pendingDeviceId;
        setPendingDeviceId(null);
        navigate(`/app/devices/${targetId}`);
      }
    }
  }

  return (
    <div className="portal-page">
      <header className="portal-page__header">
        <div>
          <h1>My devices</h1>
          <p className="portal-lead">
            Add devices individually or upload a pre-defined <strong>.csv</strong> file from Excel,
            then open each device to upload <strong>audit PDF</strong>, <strong>photos</strong>, and
            optional <strong>video URL</strong> before submitting for verification.
            {seller && seller.kycStatus !== "APPROVED"
              ? ` KYC is ${seller.kycStatus} — submit needs approval.`
              : ""}
          </p>
        </div>
        <Link className="portal__btn portal__btn--ghost" to="/app/tools">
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
        <button className="portal__btn portal__btn--primary" type="submit">
          Save &amp; continue
        </button>
      </form>

      <BulkDeviceCsvCard
        scopeLabel="My devices"
        templateFileName="cyvra-bidx-my-devices-template.csv"
        onUploaded={handleBulkUploaded}
      />

      <div tabIndex={0} role="region" aria-label="My listed devices" className="portal-table-wrap">
        <table className="portal-table">
          <thead>
            <tr>
              <th>Device</th>
              <th>Serial &amp; details</th>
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
                  <div className="trust-badges" style={{ marginTop: "0.25rem" }}>
                    {d.diagnosticVerified && (
                      <span className="trust-badge trust-badge--diag">XCQC Verified</span>
                    )}
                    {d.eraseCertified && (
                      <span className="trust-badge trust-badge--erase">CYVRA Erase™</span>
                    )}
                  </div>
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
                <td colSpan={5}>No devices yet.</td>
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

export function HomeDeviceDetailPage() {
  const { deviceId } = useParams<{ deviceId: string }>();
  return (
    <DeviceDetailWorkspace
      deviceId={deviceId}
      backTo="/app/devices"
      backLabel="Devices"
      marketplaceTo="/app/marketplace"
      toolsTo="/app/tools"
    />
  );
}

export function HomeMarketplacePage() {
  const { user } = useAuth();
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [wallet, setWallet] = useState<WalletDetail | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [bidAmount, setBidAmount] = useState<Record<string, string>>({});
  const [newAuction, setNewAuction] = useState({
    deviceId: "",
    reservePrice: "1000",
    bidIncrement: "100",
    hours: "48",
  });

  async function refresh() {
    const [a, d, w] = await Promise.all([
      apiFetch<Auction[]>("/api/v1/auctions"),
      user?.role === "SELLER" || user?.role === "INDIVIDUAL" || user?.role === "CORPORATE"
        ? apiFetch<Device[]>("/api/v1/devices")
        : Promise.resolve([] as Device[]),
      apiFetch<WalletDetail>("/api/v1/wallets/me").catch(() => null),
    ]);
    setAuctions(a);
    setDevices(d.filter((x) => x.status === "ACTIVE" || x.status === "AUTHORIZED"));
    setWallet(w);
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
          <p className="portal-lead">List authorized devices or place wallet-backed bids.</p>
        </div>
        {wallet && (
          <div className="journey-banner" style={{ margin: 0 }}>
            <strong>Wallet</strong>
            <span>
              Available: ₹{wallet.availableBalance ?? wallet.balance} · Held on bids: ₹
              {wallet.heldBalance ?? "0.00"}
            </span>
            <Link to="/app/wallet">Wallet →</Link>
          </div>
        )}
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

      <div tabIndex={0} role="region" aria-label="My listed devices" className="portal-table-wrap">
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
                        placeholder={`Min ₹${a.currentHighestBid ? Number(a.currentHighestBid) + Number(a.bidIncrement) : a.reservePrice}`}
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

      <BuyerDeviceBoard canBid={canBid} onBidPlaced={refresh} />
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
        {user?.otpVerified ? " · Email OTP verified" : " · Email OTP pending"}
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
            <Link className="portal__btn portal__btn--ghost" to="/verify-email">
              Verify email OTP
            </Link>
          )}
        </div>
      </form>
    </div>
  );
}
