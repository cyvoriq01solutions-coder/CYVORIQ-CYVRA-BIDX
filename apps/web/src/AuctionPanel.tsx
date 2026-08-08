import { useState } from "react";
import type { Auction, Bid } from "@cyvra/shared";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

interface Props {
  accessToken: string | null;
}

export function AuctionPanel({ accessToken }: Props) {
  const [deviceId, setDeviceId] = useState("");
  const [reservePrice, setReservePrice] = useState("1000");
  const [minutesFromNow, setMinutesFromNow] = useState("60");
  const [auctionId, setAuctionId] = useState("");
  const [bidAmount, setBidAmount] = useState("");
  const [auction, setAuction] = useState<Auction | null>(null);
  const [bids, setBids] = useState<Bid[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  async function call(path: string, method: string, body?: unknown) {
    const res = await fetch(`${API_URL}/api/v1/auctions${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error?.message ?? `Request failed (${res.status})`);
    return json.data;
  }

  async function handleCreate() {
    setMessage(null);
    try {
      const now = new Date();
      const end = new Date(now.getTime() + Number(minutesFromNow) * 60_000);
      const result = await call("/", "POST", {
        deviceId,
        reservePrice: Number(reservePrice),
        startTime: now.toISOString(),
        endTime: end.toISOString(),
      });
      setAuction(result as Auction);
      setAuctionId((result as Auction).id);
      setMessage(`Auction created as DRAFT, ends in ${minutesFromNow} min.`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to create auction");
    }
  }

  async function handlePublish() {
    setMessage(null);
    try {
      const result = await call(`/${auctionId}/publish`, "POST");
      setAuction(result as Auction);
      setMessage("Auction published — open for bids.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to publish");
    }
  }

  async function handleRefresh() {
    setMessage(null);
    try {
      const result = await call(`/${auctionId}`, "GET");
      setAuction(result as Auction);
      const bidList = await call(`/${auctionId}/bids`, "GET");
      setBids(bidList as Bid[]);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to load auction");
    }
  }

  async function handleBid() {
    setMessage(null);
    try {
      await call(`/${auctionId}/bids`, "POST", { amount: Number(bidAmount) });
      setMessage("Bid accepted.");
      await handleRefresh();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Bid rejected");
    }
  }

  async function handleClose() {
    setMessage(null);
    try {
      const result = await call(`/${auctionId}/close`, "POST");
      setAuction(result as Auction);
      setMessage(
        (result as Auction).winningBidId
          ? `Closed. Winning bid: ${(result as Auction).winningBidId}`
          : "Closed. No valid bids."
      );
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to close (has endTime passed?)");
    }
  }

  if (!accessToken) {
    return (
      <section style={{ marginTop: "2rem", borderTop: "1px solid #ddd", paddingTop: "1rem" }}>
        <h2 style={{ fontSize: "1.1rem" }}>Auction module</h2>
        <p style={{ color: "#666", fontSize: "0.9rem" }}>Log in above first — this panel needs an access token.</p>
      </section>
    );
  }

  return (
    <section style={{ marginTop: "2rem", borderTop: "1px solid #ddd", paddingTop: "1rem" }}>
      <h2 style={{ fontSize: "1.1rem" }}>Auction module — manual test panel</h2>
      <p style={{ color: "#666", fontSize: "0.9rem" }}>
        No WebSockets yet — click "Refresh" to see new bids. No auto-close timer — Close only
        works once endTime has passed. Paste a device ID from the Device panel above (must be
        ACTIVE, owned by you, logged in as SELLER/CORPORATE to create).
      </p>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", maxWidth: 320 }}>
        <input placeholder="device ID" value={deviceId} onChange={(e) => setDeviceId(e.target.value)} />
        <input
          placeholder="reserve price"
          value={reservePrice}
          onChange={(e) => setReservePrice(e.target.value)}
        />
        <input
          placeholder="ends in N minutes"
          value={minutesFromNow}
          onChange={(e) => setMinutesFromNow(e.target.value)}
        />
        <button onClick={handleCreate}>Create auction (DRAFT)</button>
      </div>

      <div style={{ marginTop: "1rem", display: "flex", flexDirection: "column", gap: "0.5rem", maxWidth: 320 }}>
        <input placeholder="auction ID" value={auctionId} onChange={(e) => setAuctionId(e.target.value)} />
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button onClick={handlePublish}>Publish</button>
          <button onClick={handleRefresh}>Refresh</button>
          <button onClick={handleClose}>Close</button>
        </div>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <input placeholder="bid amount" value={bidAmount} onChange={(e) => setBidAmount(e.target.value)} />
          <button onClick={handleBid}>Place bid (as BUYER)</button>
        </div>
      </div>

      {message && <p style={{ marginTop: "0.75rem" }}>{message}</p>}
      {auction && (
        <pre style={{ fontSize: "0.8rem", background: "#f5f5f5", padding: "0.5rem" }}>
          {JSON.stringify(auction, null, 2)}
        </pre>
      )}
      {bids.length > 0 && (
        <div style={{ fontSize: "0.8rem" }}>
          <strong>Bid history:</strong>
          {bids.map((b) => (
            <div key={b.id}>
              {b.amount} — {b.bidderId.slice(0, 8)}… — {b.createdAt}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
