import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { AddonPricingConfig, Device, DeviceAddonOrder } from "@cyvra/shared";
import { useAuth } from "../../auth/AuthContext.js";
import { apiFetch } from "../../lib/api.js";

/** Interactive CYVRA ERASE - Laptops & CYVRA ERASE - Mobile ecosystem integration hub. */
export function HomeToolsPage() {
  const { user } = useAuth();
  const [pricing, setPricing] = useState<AddonPricingConfig[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    void apiFetch<AddonPricingConfig[]>("/api/v1/pricing/addons", {}, { auth: false })
      .then(setPricing)
      .catch(() => setPricing([]));
    if (user?.role !== "BUYER") {
      void apiFetch<Device[]>("/api/v1/devices")
        .then(setDevices)
        .catch(() => setDevices([]));
    }
  }, [user?.role]);

  const activeAddons: Array<{ device: Device; addon: DeviceAddonOrder }> = [];
  for (const d of devices) {
    for (const a of d.addons ?? []) {
      if (a.mode !== "DECLINED") {
        activeAddons.push({ device: d, addon: a });
      }
    }
  }

  const laptopSelf = pricing.find(
    (p) => p.product === "CYVRA_ERASE_LAPTOPS" && p.mode === "SELF_RUN",
  );
  const laptopHub = pricing.find(
    (p) => p.product === "CYVRA_ERASE_LAPTOPS" && p.mode === "MANAGED_HUB",
  );
  const mobileSelf = pricing.find(
    (p) => p.product === "CYVRA_ERASE_MOBILE" && p.mode === "SELF_RUN",
  );
  const mobileHub = pricing.find(
    (p) => p.product === "CYVRA_ERASE_MOBILE" && p.mode === "MANAGED_HUB",
  );

  const devicesBase = user?.role === "CORPORATE" ? "/corporate/assets" : "/app/devices";

  return (
    <div className="portal-page">
      <header className="portal-page__header">
        <div>
          <p className="portal-kicker">CYVORIQ Sanitization &amp; Verification Software</p>
          <h1>CYVRA ERASE™ &amp; XCQC™ Hub</h1>
          <p className="portal-lead">
            When you add a Laptop or Mobile device for sale, BidX automatically offers the matching
            CYVRA ERASE add-on (deducted at settlement or paid upfront). Reports preserve strict
            evidence separation: diagnostic reports (Report D / Report 1) vs. certified sanitization
            proof (Report S / Final Report).
          </p>
        </div>
        <Link className="portal__btn portal__btn--primary" to={devicesBase}>
          Add device &amp; choose protection
        </Link>
      </header>

      <div className="door-grid" style={{ marginBottom: "1.5rem" }}>
        <article className="portal-card">
          <p className="portal-kicker">Windows Laptops &amp; Desktops</p>
          <h2>CYVRA ERASE - Laptops</h2>
          <p className="portal-lead">
            License-bound Windows assessment &amp; Mode S sanitization software on{" "}
            <strong>cyvra.co.in</strong> (Report A Intake · Report D Diagnostics · Report S
            Sanitization).
          </p>
          <ul className="evidence-list">
            <li>Licensed Self-Run Token: ₹{laptopSelf?.feeInr ?? "299.00"} / device</li>
            <li>Managed CYVORIQ Hub Wipe: ₹{laptopHub?.feeInr ?? "599.00"} / device</li>
          </ul>
          <div className="portal-page__actions" style={{ marginTop: "1rem" }}>
            <a
              className="portal__btn portal__btn--primary"
              href={laptopSelf?.portalUrl ?? "https://cyvra.co.in/download"}
              target="_blank"
              rel="noreferrer"
            >
              Open cyvra.co.in ↗
            </a>
            <Link className="portal__btn portal__btn--ghost" to={devicesBase}>
              Register Laptop Lot
            </Link>
          </div>
        </article>

        <article className="portal-card">
          <p className="portal-kicker">Smartphones &amp; Tablets</p>
          <h2>CYVRA ERASE - Mobile</h2>
          <p className="portal-lead">
            7-domain mobile hardware verification and sanitization lifecycle on{" "}
            <strong>cyvoriq.co.in</strong> (Report 1 Verification · Final Report Erasure Proof).
          </p>
          <ul className="evidence-list">
            <li>Licensed App Plan Token: ₹{mobileSelf?.feeInr ?? "199.00"} / device</li>
            <li>Managed CYVORIQ Lab Wipe: ₹{mobileHub?.feeInr ?? "399.00"} / device</li>
          </ul>
          <div className="portal-page__actions" style={{ marginTop: "1rem" }}>
            <a
              className="portal__btn portal__btn--primary"
              href={mobileSelf?.portalUrl ?? "https://cyvoriq.co.in/create-account"}
              target="_blank"
              rel="noreferrer"
            >
              Open cyvoriq.co.in ↗
            </a>
            <Link className="portal__btn portal__btn--ghost" to={devicesBase}>
              Register Mobile Lot
            </Link>
          </div>
        </article>
      </div>

      <section className="portal-section">
        <h2>Your active CYVRA ERASE add-on entitlements</h2>
        {copied && <p className="portal-alert portal-alert--info">Copied token {copied}</p>}
        <div tabIndex={0} role="region" aria-label="Active CYVRA ERASE entitlements" className="portal-table-wrap">
          <table className="portal-table">
            <thead>
              <tr>
                <th>Device</th>
                <th>Product &amp; mode</th>
                <th>Status</th>
                <th>Token / Ref</th>
                <th>Fee</th>
              </tr>
            </thead>
            <tbody>
              {activeAddons.map(({ device, addon }) => (
                <tr key={addon.id}>
                  <td>
                    <Link to={`${devicesBase}/${device.id}`}>
                      {device.manufacturer} {device.model}
                    </Link>
                  </td>
                  <td>
                    {addon.product === "CYVRA_ERASE_LAPTOPS" ? "Laptops" : "Mobile"} ·{" "}
                    {addon.mode.replace("_", " ")}
                  </td>
                  <td>
                    <span className="status-pill status-pill--active">
                      {addon.status.replaceAll("_", " ")}
                    </span>
                  </td>
                  <td>
                    {addon.activationToken ? (
                      <button
                        type="button"
                        className="portal__btn portal__btn--ghost"
                        onClick={() => {
                          void navigator.clipboard?.writeText(addon.activationToken!);
                          setCopied(addon.activationToken!);
                        }}
                      >
                        {addon.activationToken} (Copy)
                      </button>
                    ) : (
                      addon.certificateRef ?? "Hub Queue"
                    )}
                  </td>
                  <td>
                    ₹{addon.feeInr}{" "}
                    <span className="muted">
                      ({addon.billingType === "WALLET" ? "Wallet" : "At settlement"})
                    </span>
                  </td>
                </tr>
              ))}
              {activeAddons.length === 0 && (
                <tr>
                  <td colSpan={5}>
                    No active CYVRA ERASE add-on orders yet. Add a device to trigger the
                    protection selector.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
