import { useState } from "react";
import type { Device, DeviceCategory } from "@cyvra/shared";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

interface Props {
  accessToken: string | null;
}

const CATEGORIES: DeviceCategory[] = [
  "LAPTOP",
  "DESKTOP",
  "MOBILE",
  "TABLET",
  "SERVER",
  "NETWORKING",
  "PERIPHERAL",
];

export function DevicePanel({ accessToken }: Props) {
  const [category, setCategory] = useState<DeviceCategory>("LAPTOP");
  const [manufacturer, setManufacturer] = useState("");
  const [model, setModel] = useState("");
  const [devices, setDevices] = useState<Device[]>([]);
  const [imageUrl, setImageUrl] = useState("");
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function call(path: string, method: string, body?: unknown) {
    const res = await fetch(`${API_URL}/api/v1/devices${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 204) return null;
    const json = await res.json();
    if (!res.ok) throw new Error(json.error?.message ?? `Request failed (${res.status})`);
    return json.data;
  }

  async function handleCreate() {
    setMessage(null);
    try {
      await call("/", "POST", { category, manufacturer, model });
      setMessage("Device registered as DRAFT.");
      await handleList();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to register device");
    }
  }

  async function handleList() {
    setMessage(null);
    try {
      const result = await call("/", "GET");
      setDevices(result as Device[]);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to list devices");
    }
  }

  async function handleActivate(deviceId: string) {
    setMessage(null);
    try {
      await call(`/${deviceId}/activate`, "POST");
      setMessage(`Device ${deviceId.slice(0, 8)}… activated.`);
      await handleList();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to activate device");
    }
  }

  async function handleAddImage() {
    if (!selectedDeviceId) return;
    setMessage(null);
    try {
      await call(`/${selectedDeviceId}/images`, "POST", { url: imageUrl });
      setMessage("Image added.");
      setImageUrl("");
      await handleList();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to add image");
    }
  }

  if (!accessToken) {
    return (
      <section style={{ marginTop: "2rem", borderTop: "1px solid #ddd", paddingTop: "1rem" }}>
        <h2 style={{ fontSize: "1.1rem" }}>Device module</h2>
        <p style={{ color: "#666", fontSize: "0.9rem" }}>
          Register or log in above as role SELLER or CORPORATE first — this panel needs an access
          token.
        </p>
      </section>
    );
  }

  return (
    <section style={{ marginTop: "2rem", borderTop: "1px solid #ddd", paddingTop: "1rem" }}>
      <h2 style={{ fontSize: "1.1rem" }}>Device module — manual test panel</h2>
      <p style={{ color: "#666", fontSize: "0.9rem" }}>
        No AI assessment yet (deferred per plan). Images are URLs, not real uploads — object
        storage isn't wired up. A device starts DRAFT (editable), then Activate locks it.
      </p>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", maxWidth: 320 }}>
        <select value={category} onChange={(e) => setCategory(e.target.value as DeviceCategory)}>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input
          type="text"
          placeholder="manufacturer"
          value={manufacturer}
          onChange={(e) => setManufacturer(e.target.value)}
        />
        <input type="text" placeholder="model" value={model} onChange={(e) => setModel(e.target.value)} />
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button onClick={handleCreate}>Register device</button>
          <button onClick={handleList}>List my devices</button>
        </div>
      </div>

      {message && <p style={{ marginTop: "0.75rem" }}>{message}</p>}

      {devices.length > 0 && (
        <div style={{ marginTop: "1rem" }}>
          {devices.map((d) => (
            <div
              key={d.id}
              style={{ border: "1px solid #ddd", padding: "0.5rem", marginBottom: "0.5rem", fontSize: "0.85rem" }}
            >
              <strong>
                {d.manufacturer} {d.model}
              </strong>{" "}
              ({d.category}) — {d.status} — {d.images?.length ?? 0} image(s)
              <div style={{ marginTop: "0.3rem", display: "flex", gap: "0.4rem" }}>
                {d.status === "DRAFT" && (
                  <button onClick={() => handleActivate(d.id)}>Activate</button>
                )}
                <button onClick={() => setSelectedDeviceId(d.id)}>Select for image upload</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedDeviceId && (
        <div style={{ marginTop: "0.5rem", display: "flex", gap: "0.5rem", maxWidth: 320 }}>
          <input
            type="text"
            placeholder="image URL"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
          />
          <button onClick={handleAddImage}>Add image</button>
        </div>
      )}
    </section>
  );
}
