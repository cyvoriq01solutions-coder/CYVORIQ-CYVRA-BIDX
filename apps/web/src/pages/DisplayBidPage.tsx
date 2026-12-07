import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { DeviceCategory, PublicLot } from "@cyvra/shared";
import { API_URL, apiFetch } from "../lib/api.js";

function CategoryArtwork({ category }: { category: DeviceCategory }) {
  const label = category === "MOBILE" ? "Mobile" : category === "LAPTOP" ? "Laptop" : category;
  return (
    <div className="catalog-card__thumb-fallback" aria-label={`${label} placeholder`}>
      <svg viewBox="0 0 64 48" width="56" height="42" fill="none" stroke="currentColor" strokeWidth="2.2">
        {category === "MOBILE" || category === "TABLET" ? (
          <>
            <rect x="21" y="5" width="22" height="38" rx="4" />
            <line x1="29" y1="38" x2="35" y2="38" />
          </>
        ) : (
          <>
            <rect x="12" y="8" width="40" height="25" rx="2" />
            <path d="M6 38h52" strokeLinecap="round" />
          </>
        )}
      </svg>
      <span>{label}</span>
    </div>
  );
}

function lotImageUrl(lot: PublicLot): string | null {
  const first = lot.device.images[0];
  if (!first) return null;
  if (first.url.startsWith("http")) return first.url;
  return `${API_URL}${first.url}`;
}

function formatRemaining(endTime: string): string {
  const diffMs = new Date(endTime).getTime() - Date.now();
  if (diffMs <= 0) return "Ended";
  const hrs = Math.floor(diffMs / 3600_000);
  const mins = Math.floor((diffMs % 3600_000) / 60_000);
  if (hrs >= 24) return `${Math.floor(hrs / 24)}d ${hrs % 24}h left`;
  return `${hrs}h ${mins}m left`;
}

function PublicHeader() {
  return (
    <nav className="landing__nav" style={{ borderBottom: "1px solid var(--cq-line)", background: "#fff" }}>
      <Link to="/" className="landing__nav-brand" style={{ textDecoration: "none" }}>
        <img src="/logo.png" alt="CYVORIQ" className="landing__nav-logo" />
        <span>CYVRA BidX</span>
      </Link>
      <div className="landing__nav-links">
        <Link to="/display-bid">Display Bid</Link>
        <Link to="/sell">Sell</Link>
        <Link to="/bid">Bid</Link>
        <Link to="/login" className="landing__nav-cta">
          Sign in
        </Link>
      </div>
    </nav>
  );
}

/** Public live catalog showcase of verified CYVRA BidX auction lots with two-tier Erase & XCQC seals. */
export function DisplayBidCatalogPage() {
  const [lots, setLots] = useState<PublicLot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<DeviceCategory | "ALL">("ALL");
  const [eraseOnly, setEraseOnly] = useState(false);

  useEffect(() => {
    void apiFetch<PublicLot[]>("/api/v1/auctions/catalog", {}, { auth: false })
      .then(setLots)
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load catalog"))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return lots.filter((lot) => {
      if (category !== "ALL" && lot.device.category !== category) return false;
      if (eraseOnly && !lot.device.eraseCertified) return false;
      if (!q) return true;
      return `${lot.device.manufacturer} ${lot.device.model} ${lot.device.category}`
        .toLowerCase()
        .includes(q);
    });
  }, [lots, query, category, eraseOnly]);

  return (
    <div className="portal">
      <PublicHeader />
      <main className="portal__main">
        <header className="portal-page__header">
          <div>
            <p className="portal-kicker">Public Showcase</p>
            <h1>Display Bid · Verified Lots</h1>
            <p className="portal-lead">
              Every lot is reviewed by CYVORIQ Tech Admin and displays honest diagnostic vs. data
              sanitization badges (XCQC Diagnostic Verified vs. CYVRA Erase™ Sanitized).
            </p>
          </div>
          <div className="portal-page__actions">
            <Link className="portal__btn portal__btn--primary" to="/bid">
              Register to bid
            </Link>
            <Link className="portal__btn portal__btn--ghost" to="/sell">
              Sell devices
            </Link>
          </div>
        </header>

        <div className="portal-form" style={{ marginBottom: "1.5rem" }}>
          <div className="portal-form__grid">
            <label>
              Search brand or model
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Apple, ThinkPad, Latitude…"
              />
            </label>
            <label>
              Category
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as DeviceCategory | "ALL")}
              >
                <option value="ALL">All categories</option>
                <option value="LAPTOP">Laptops</option>
                <option value="MOBILE">Mobiles</option>
                <option value="DESKTOP">Desktops</option>
                <option value="TABLET">Tablets</option>
                <option value="SERVER">Servers</option>
                <option value="NETWORKING">Networking</option>
                <option value="PERIPHERAL">Peripherals</option>
              </select>
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", alignSelf: "end" }}>
              <input
                type="checkbox"
                checked={eraseOnly}
                onChange={(e) => setEraseOnly(e.target.checked)}
              />
              CYVRA Erase™ Sanitized only
            </label>
          </div>
        </div>

        {error && <p className="portal-alert">{error}</p>}
        {loading ? (
          <p className="muted">Loading verified auction lots…</p>
        ) : filtered.length === 0 ? (
          <div className="portal-card">
            <h2>No live auction lots match your filter</h2>
            <p className="portal-lead">
              Verified seller lots appear here automatically once authorized by Tech Admin and
              published on the auction floor.
            </p>
          </div>
        ) : (
          <div className="catalog-grid">
            {filtered.map((lot) => {
              const img = lotImageUrl(lot);
              return (
                <article key={lot.id} className="catalog-card">
                  <div className="catalog-card__media">
                    {img ? (
                      <img src={img} alt={`${lot.device.manufacturer} ${lot.device.model}`} />
                    ) : (
                      <CategoryArtwork category={lot.device.category} />
                    )}
                    {lot.device.certGrade && (
                      <span className="catalog-card__badge">Grade {lot.device.certGrade}</span>
                    )}
                  </div>
                  <div className="catalog-card__body">
                    <p className="portal-kicker">{lot.device.category}</p>
                    <h2>
                      {lot.device.manufacturer} {lot.device.model}
                    </h2>
                    <div className="trust-badges">
                      {lot.device.diagnosticVerified && (
                        <span className="trust-badge trust-badge--diag">XCQC Verified</span>
                      )}
                      {lot.device.eraseCertified && (
                        <span className="trust-badge trust-badge--erase">CYVRA Erase™</span>
                      )}
                    </div>
                    <div className="catalog-card__stats">
                      <div>
                        <span className="muted">Current bid</span>
                        <strong>₹{lot.currentHighestBid ?? lot.reservePrice}</strong>
                      </div>
                      <div>
                        <span className="muted">Increment</span>
                        <strong>+₹{lot.bidIncrement}</strong>
                      </div>
                    </div>
                    <p className="muted" style={{ margin: 0 }}>
                      {formatRemaining(lot.endTime)} · Closes {new Date(lot.endTime).toLocaleDateString()}
                    </p>
                    <div className="portal-page__actions" style={{ marginTop: "0.75rem" }}>
                      <Link className="portal__btn portal__btn--ghost" to={`/display-bid/${lot.id}`}>
                        Inspect lot
                      </Link>
                      <Link className="portal__btn portal__btn--primary" to="/bid/login">
                        Bid now
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

/** Public detail view for a single verified Display Bid lot showing honest diagnostic vs erase proof. */
export function DisplayBidLotPage() {
  const { lotId } = useParams<{ lotId: string }>();
  const [lot, setLot] = useState<PublicLot | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!lotId) return;
    void apiFetch<PublicLot>(`/api/v1/auctions/catalog/${lotId}`, {}, { auth: false })
      .then(setLot)
      .catch((err) => setError(err instanceof Error ? err.message : "Lot not found"));
  }, [lotId]);

  return (
    <div className="portal">
      <PublicHeader />
      <main className="portal__main">
        <p style={{ marginBottom: "1rem" }}>
          <Link to="/display-bid">← Back to Display Bid</Link>
        </p>
        {error && <p className="portal-alert">{error}</p>}
        {!lot && !error && <p className="muted">Loading lot specification…</p>}
        {lot && (
          <section className="portal-card" style={{ display: "grid", gap: "1.25rem" }}>
            <header className="portal-page__header" style={{ marginBottom: 0 }}>
              <div>
                <p className="portal-kicker">
                  {lot.device.category} · Grade {lot.device.certGrade}
                </p>
                <h1>
                  {lot.device.manufacturer} {lot.device.model}
                </h1>
                <div className="trust-badges" style={{ marginTop: "0.45rem" }}>
                  {lot.device.diagnosticVerified && (
                    <span className="trust-badge trust-badge--diag">XCQC Diagnostic Verified</span>
                  )}
                  {lot.device.eraseCertified && (
                    <span className="trust-badge trust-badge--erase">CYVRA Erase™ Sanitized</span>
                  )}
                </div>
              </div>
              <div className="portal-page__actions">
                <Link className="portal__btn portal__btn--primary" to="/bid/register">
                  Register to place bid
                </Link>
                <Link className="portal__btn portal__btn--ghost" to="/bid/login">
                  Bidder sign in
                </Link>
              </div>
            </header>

            <div className="portal-metrics" style={{ marginBottom: 0 }}>
              <div>
                <span className="muted">Current highest bid</span>
                <p className="portal-stat">₹{lot.currentHighestBid ?? "No bids yet"}</p>
              </div>
              <div>
                <span className="muted">Reserve price</span>
                <p className="portal-stat">₹{lot.reservePrice}</p>
              </div>
              <div>
                <span className="muted">Bid increment</span>
                <p className="portal-stat">₹{lot.bidIncrement}</p>
              </div>
              <div>
                <span className="muted">Time remaining</span>
                <p className="portal-stat">{formatRemaining(lot.endTime)}</p>
              </div>
            </div>

            <div>
              <h2>Verification &amp; condition notes</h2>
              <p className="portal-lead">
                {lot.device.conditionNotes ??
                  "Verified hardware lot inspected under CYVORIQ XCQC workflow."}
              </p>
              {lot.device.accessories && (
                <p className="muted" style={{ marginTop: "0.35rem" }}>
                  Included accessories: {lot.device.accessories}
                </p>
              )}
              {lot.device.priceRangeMin && lot.device.priceRangeMax && (
                <p className="muted">
                  Reference valuation band: ₹{lot.device.priceRangeMin} – ₹{lot.device.priceRangeMax}
                </p>
              )}
            </div>

            <div>
              <h2>Attached certificates &amp; evidence ({lot.device.evidence.length})</h2>
              <ul className="evidence-list">
                {lot.device.evidence.map((ev) => (
                  <li key={ev.id}>
                    <strong>{ev.type}</strong>
                    {ev.reportKind ? ` [${ev.reportKind}]` : ""} — {ev.fileName}
                    {ev.certificateRef ? ` · Ref: ${ev.certificateRef}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
