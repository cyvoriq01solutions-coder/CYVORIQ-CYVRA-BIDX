import { useEffect, useId, useRef, useState } from "react";
import type {
  AddonPricingConfig,
  Device,
  DeviceAddonOrder,
  EraseAddonProduct,
} from "@cyvra/shared";
import { apiFetch, ApiClientError } from "../lib/api.js";

const FALLBACK_CONFIGS: Record<
  EraseAddonProduct,
  {
    name: string;
    appDomain: string;
    appUrl: string;
    reportsSummary: string;
    selfFee: string;
    hubFee: string;
  }
> = {
  CYVRA_ERASE_LAPTOPS: {
    name: "CYVRA ERASE - Laptops",
    appDomain: "cyvra.co.in",
    appUrl: "https://cyvra.co.in/download",
    reportsSummary:
      "Covers Windows Laptops/Desktops with hardware diagnostics (Report D) and verified Mode S sanitization (Report S).",
    selfFee: "299.00",
    hubFee: "599.00",
  },
  CYVRA_ERASE_MOBILE: {
    name: "CYVRA ERASE - Mobile",
    appDomain: "cyvoriq.co.in",
    appUrl: "https://cyvoriq.co.in/create-account",
    reportsSummary:
      "Covers Smartphones/Tablets across 7 verification domains (Report 1) and verified sanitization (Final Report).",
    selfFee: "199.00",
    hubFee: "399.00",
  },
};

export interface EraseAddonModalTarget {
  product: EraseAddonProduct;
  device?: Device;
  batchDeviceIds?: string[];
  batchLabel?: string;
}

/** Amazon-style extended protection offer modal for CYVRA ERASE - Laptops & CYVRA ERASE - Mobile. */
export function EraseAddonModal({
  target,
  onClose,
  onCompleted,
}: {
  target: EraseAddonModalTarget | null;
  onClose: () => void;
  onCompleted: (orders: DeviceAddonOrder[]) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [configs, setConfigs] = useState<AddonPricingConfig[]>([]);
  const [billingType, setBillingType] = useState<"DEDUCT_AT_SETTLEMENT" | "WALLET">(
    "DEDUCT_AT_SETTLEMENT",
  );
  const [issuedOrders, setIssuedOrders] = useState<DeviceAddonOrder[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void apiFetch<AddonPricingConfig[]>("/api/v1/pricing/addons", {}, { auth: false })
      .then(setConfigs)
      .catch(() => setConfigs([]));
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (target) {
      setError(null);
      setIssuedOrders(null);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.returnValue = "";
      dialog.close();
    }
  }, [target]);

  // Fallback click-outside light-dismiss handler for browsers lacking <dialog closedby>.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, []);

  if (!target) {
    return <dialog ref={dialogRef} className="addon-dialog" />;
  }

  const meta = FALLBACK_CONFIGS[target.product];
  const selfCfg = configs.find((c) => c.product === target.product && c.mode === "SELF_RUN");
  const hubCfg = configs.find((c) => c.product === target.product && c.mode === "MANAGED_HUB");
  const selfFee = selfCfg?.feeInr ?? meta.selfFee;
  const hubFee = hubCfg?.feeInr ?? meta.hubFee;
  const isBatch = Boolean(target.batchDeviceIds && target.batchDeviceIds.length > 0);
  const count = isBatch ? target.batchDeviceIds!.length : 1;

  async function chooseMode(mode: "SELF_RUN" | "MANAGED_HUB" | "DECLINED") {
    if (!target) return;
    setError(null);
    setBusy(mode);
    try {
      let result: DeviceAddonOrder[];
      if (target.batchDeviceIds && target.batchDeviceIds.length > 0) {
        result = await apiFetch<DeviceAddonOrder[]>("/api/v1/devices/batch/addons", {
          method: "POST",
          body: JSON.stringify({
            deviceIds: target.batchDeviceIds,
            mode,
            billingType,
          }),
        });
      } else if (target.device) {
        const one = await apiFetch<DeviceAddonOrder>(
          `/api/v1/devices/${target.device.id}/addons`,
          {
            method: "POST",
            body: JSON.stringify({ mode, billingType }),
          },
        );
        result = [one];
      } else {
        result = [];
      }

      if (mode === "SELF_RUN" && result.some((o) => o.activationToken)) {
        setIssuedOrders(result);
      } else {
        onCompleted(result);
        onClose();
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not save protection choice.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="addon-dialog"
      {...({ closedby: "any" } as Record<string, string>)}
      aria-labelledby={titleId}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = "";
        if (issuedOrders) {
          onCompleted(issuedOrders);
        }
        onClose();
      }}
    >
      <div className="addon-dialog__head">
        <div>
          <p className="portal-kicker">Recommended Seller Protection Add-On</p>
          <h1 id={titleId}>Protect your sale with {meta.name}</h1>
          <p className="muted" style={{ margin: "0.25rem 0 0" }}>
            {isBatch
              ? `${count} eligible fleet devices (${target.batchLabel ?? meta.name})`
              : `${target.device?.manufacturer} ${target.device?.model} (${target.device?.category})`}
          </p>
        </div>
        <button
          type="button"
          className="addon-dialog__close"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close protection offer"
        >
          Close
        </button>
      </div>

      {!issuedOrders ? (
        <>
          <div className="addon-dialog__value-strip">
            <strong>Earn the CYVRA Erase™ Sanitized seal on Display Bid</strong>
            <span>{meta.reportsSummary}</span>
            <span>
              Diagnostics (Report D / Report 1) and Sanitization Proof (Report S / Final Report) are
              tracked separately so institutional buyers trust every lot.
            </span>
          </div>

          <div className="addon-dialog__billing" role="radiogroup" aria-label="Billing timing">
            <span>Fee billing:</span>
            <label>
              <input
                type="radio"
                name="addonBilling"
                checked={billingType === "DEDUCT_AT_SETTLEMENT"}
                onChange={() => setBillingType("DEDUCT_AT_SETTLEMENT")}
              />
              ₹0 today — deduct from auction settlement on sale
            </label>
            <label>
              <input
                type="radio"
                name="addonBilling"
                checked={billingType === "WALLET"}
                onChange={() => setBillingType("WALLET")}
              />
              Pay now from pre-escrow wallet
            </label>
          </div>

          <div className="addon-dialog__options">
            <article className="addon-option-card addon-option-card--featured">
              <div>
                <p className="portal-kicker">Available Today · Recommended</p>
                <h2 style={{ margin: "0.15rem 0 0.35rem" }}>Managed CYVORIQ Hub Wipe</h2>
                <p className="muted">
                  {hubCfg?.description ??
                    "Upload device photos now; CYVORIQ hub engineers run full sanitization & attach verified wipe proof."}
                </p>
              </div>
              <div style={{ display: "grid", gap: "0.55rem" }}>
                <div className="addon-option-card__price">
                  ₹{Number(hubFee).toFixed(0)} <span className="muted">/ device</span>
                </div>
                <button
                  type="button"
                  className="portal__btn portal__btn--primary"
                  disabled={Boolean(busy)}
                  autoFocus
                  onClick={() => void chooseMode("MANAGED_HUB")}
                >
                  {busy === "MANAGED_HUB"
                    ? "Scheduling Hub Wipe…"
                    : `Add Managed Hub Wipe (₹${(Number(hubFee) * count).toFixed(0)})`}
                </button>
              </div>
            </article>

            <article className="addon-option-card">
              <div>
                <p className="portal-kicker">Licensed App Entitlement</p>
                <h2 style={{ margin: "0.15rem 0 0.35rem" }}>Self-Run via {meta.appDomain}</h2>
                <p className="muted">
                  {selfCfg?.description ??
                    `Generates a server-bound activation token for ${meta.appDomain} with automated webhook certificate sync.`}
                </p>
              </div>
              <div style={{ display: "grid", gap: "0.55rem" }}>
                <div className="addon-option-card__price">
                  ₹{Number(selfFee).toFixed(0)} <span className="muted">/ device</span>
                </div>
                <button
                  type="button"
                  className="portal__btn portal__btn--ghost"
                  disabled={Boolean(busy)}
                  onClick={() => void chooseMode("SELF_RUN")}
                >
                  {busy === "SELF_RUN"
                    ? "Issuing License Token…"
                    : `Get License Token (₹${(Number(selfFee) * count).toFixed(0)})`}
                </button>
              </div>
            </article>
          </div>

          {error && <p className="portal-alert">{error}</p>}

          <div className="portal-page__actions" style={{ justifyContent: "space-between" }}>
            <button
              type="button"
              className="portal__btn portal__btn--ghost"
              disabled={Boolean(busy)}
              onClick={() => void chooseMode("DECLINED")}
            >
              {busy === "DECLINED"
                ? "Continuing…"
                : "No thanks, I already wiped / will upload my own Audit PDF"}
            </button>
          </div>
        </>
      ) : (
        <div className="addon-token-box">
          <p className="portal-kicker">Activation Token Issued</p>
          <h2 style={{ margin: 0 }}>{meta.name} ready for activation</h2>
          <p style={{ margin: 0 }}>
            Sign in at{" "}
            <a href={issuedOrders[0]?.portalUrl ?? meta.appUrl} target="_blank" rel="noreferrer">
              {meta.appDomain} ↗
            </a>{" "}
            and link your activation token(s). Once wiped, your signed Report S / Final Report
            syncs automatically to your device evidence.
          </p>
          <div style={{ display: "grid", gap: "0.45rem" }}>
            {issuedOrders.map((ord) => (
              <div key={ord.id} style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
                <span className="addon-token-code">{ord.activationToken}</span>
                <button
                  type="button"
                  className="portal__btn portal__btn--ghost"
                  onClick={() => void navigator.clipboard?.writeText(ord.activationToken ?? "")}
                >
                  Copy
                </button>
              </div>
            ))}
          </div>
          <div className="portal-page__actions" style={{ marginTop: "0.5rem" }}>
            <a
              className="portal__btn portal__btn--primary"
              href={issuedOrders[0]?.portalUrl ?? meta.appUrl}
              target="_blank"
              rel="noreferrer"
            >
              Open {meta.appDomain} ↗
            </a>
            <button
              type="button"
              className="portal__btn portal__btn--ghost"
              onClick={() => {
                onCompleted(issuedOrders);
                onClose();
              }}
            >
              Continue to device evidence →
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
