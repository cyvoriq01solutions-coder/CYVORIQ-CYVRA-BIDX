import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type { Auction, Device, SellerProfile, BuyerProfile } from "@cyvra/shared";
import { useAuth } from "../../auth/AuthContext.js";
import { apiFetch, ApiClientError } from "../../lib/api.js";

export function HomeDashboard() {
  const { user } = useAuth();
  const [devices, setDevices] = useState<Device[]>([]);
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [seller, setSeller] = useState<SellerProfile | null>(null);
  const [buyer, setBuyer] = useState<BuyerProfile | null>(null);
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
        if (user?.role === "BUYER" || user?.role === "INDIVIDUAL") {
          try {
            setBuyer(await apiFetch<BuyerProfile>("/api/v1/buyer/me"));
          } catch {
            setBuyer(null);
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

  const live = auctions.filter((a) => a.status === "PUBLISHED");

  return (
    <div className="portal-page">
      <header className="portal-page__header">
        <div>
          <p className="portal-kicker">Home user</p>
          <h1>Welcome back{user?.email ? `, ${user.email.split("@")[0]}` : ""}</h1>
          <p className="portal-lead">Your technology asset journey starts here.</p>
        </div>
        <div className="portal-page__actions">
          {user?.role === "SELLER" || user?.role === "INDIVIDUAL" ? (
            <Link className="portal__btn portal__btn--primary" to="/app/devices">
              Sell a device
            </Link>
          ) : null}
          {(user?.role === "BUYER" || user?.role === "INDIVIDUAL") && (
            <Link className="portal__btn portal__btn--primary" to="/app/marketplace">
              Explore marketplace
            </Link>
          )}
        </div>
      </header>

      {error && <p className="portal-alert">{error}</p>}

      <div className="portal-cards">
        <div className="portal-card">
          <h2>My assets</h2>
          <p className="portal-stat">{devices.length}</p>
          <p>Devices in your catalog</p>
          <Link to="/app/devices">Manage devices →</Link>
        </div>
        <div className="portal-card">
          <h2>Live auctions</h2>
          <p className="portal-stat">{live.length}</p>
          <p>Published marketplace lots</p>
          <Link to="/app/marketplace">View marketplace →</Link>
        </div>
        <div className="portal-card">
          <h2>Profile</h2>
          <p className="portal-stat">{user?.role === "BUYER" ? (buyer ? "Ready" : "Setup") : seller ? "Ready" : "Setup"}</p>
          <p>{user?.role === "BUYER" ? "Buyer profile" : "Seller KYC status"}</p>
          <Link to="/app/profile">Open profile →</Link>
        </div>
      </div>
    </div>
  );
}

export function HomeDevicesPage() {
  const { user } = useAuth();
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

  if (user?.role === "BUYER") {
    return (
      <div className="portal-page">
        <h1>My devices</h1>
        <p className="portal-lead">
          Buyer-only accounts purchase through the marketplace. Individual Home accounts can list
          devices here. Open <Link to="/app/marketplace">Marketplace</Link>.
        </p>
      </div>
    );
  }

  async function createDevice(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    try {
      await apiFetch("/api/v1/devices", {
        method: "POST",
        body: JSON.stringify({
          category: form.category,
          manufacturer: form.manufacturer,
          model: form.model,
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
      setMessage("Device saved as draft.");
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Could not create device");
    }
  }

  async function activate(id: string) {
    setMessage(null);
    try {
      await apiFetch(`/api/v1/devices/${id}/activate`, { method: "POST" });
      await refresh();
      setMessage("Device activated and ready for auction.");
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Activate failed");
    }
  }

  return (
    <div className="portal-page">
      <header className="portal-page__header">
        <div>
          <h1>My devices</h1>
          <p className="portal-lead">Submit device details, activate, then list for bidding.</p>
        </div>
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
        </div>
        <button className="portal__btn portal__btn--primary" type="submit">
          Save draft device
        </button>
      </form>

      <div className="portal-table-wrap">
        <table className="portal-table">
          <thead>
            <tr>
              <th>Device</th>
              <th>Status</th>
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
                  <span className={`status-pill status-pill--${d.status.toLowerCase()}`}>
                    {d.status}
                  </span>
                </td>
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
                  {d.status === "ACTIVE" && (
                    <Link to="/app/marketplace" className="portal__btn portal__btn--ghost">
                      Create auction →
                    </Link>
                  )}
                </td>
              </tr>
            ))}
            {devices.length === 0 && (
              <tr>
                <td colSpan={3}>No devices yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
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
          <p className="portal-lead">Verified listings with transparent bidding.</p>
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
                    {d.manufacturer} {d.model} ({d.status})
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
      } catch {
        setProfile(null);
      }
    })();
  }, [base]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    try {
      if (!profile) {
        const created = await apiFetch<SellerProfile | BuyerProfile>(base, {
          method: "POST",
          body: JSON.stringify({
            displayName,
            businessName: businessName || undefined,
            ...(isSellerSide
              ? { panNumber: panNumber || undefined, bankIfsc: bankIfsc || undefined }
              : {}),
          }),
        });
        setProfile(created);
        setMessage("Profile created.");
      } else {
        const updated = await apiFetch<SellerProfile | BuyerProfile>(`${base}/me`, {
          method: "PATCH",
          body: JSON.stringify({
            displayName,
            businessName: businessName || undefined,
            ...(isSellerSide
              ? { panNumber: panNumber || undefined, bankIfsc: bankIfsc || undefined }
              : {}),
          }),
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
      setMessage("KYC submitted for review.");
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "KYC submit failed");
    }
  }

  return (
    <div className="portal-page">
      <h1>Profile</h1>
      <p className="portal-lead">
        Account: {user?.email} · Role: {user?.role}
      </p>
      {message && <p className="portal-alert">{message}</p>}
      <form className="portal-form" onSubmit={save}>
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
              PAN (optional)
              <input value={panNumber} onChange={(e) => setPanNumber(e.target.value)} />
            </label>
            <label>
              Bank IFSC (optional)
              <input value={bankIfsc} onChange={(e) => setBankIfsc(e.target.value)} />
            </label>
          </>
        )}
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
        </div>
      </form>
    </div>
  );
}
