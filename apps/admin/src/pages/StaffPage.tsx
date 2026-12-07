import { useEffect, useState, type FormEvent } from "react";
import { apiFetch, ApiClientError } from "@cyvra/staff-web";

interface AllowlistRow {
  id: string;
  email: string;
  adminKind: "SUPER" | "TECH" | "ACCOUNTS";
  notes: string | null;
  claimedAt: string | null;
  createdAt: string;
}

/** Super Admin staff allowlist management for @cyvoriq.in and @cyvoriq.com seats. */
export function StaffPage() {
  const [rows, setRows] = useState<AllowlistRow[]>([]);
  const [email, setEmail] = useState("");
  const [adminKind, setAdminKind] = useState<"SUPER" | "TECH" | "ACCOUNTS">("TECH");
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  async function refresh() {
    setRows(await apiFetch<AllowlistRow[]>("/api/v1/admin/allowlist"));
  }

  useEffect(() => {
    void refresh().catch((err) => setMessage(err instanceof Error ? err.message : "Load failed"));
  }, []);

  async function add(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    try {
      await apiFetch("/api/v1/admin/allowlist", {
        method: "POST",
        body: JSON.stringify({
          email: email.trim(),
          adminKind,
          notes: notes.trim() || undefined,
        }),
      });
      setEmail("");
      setNotes("");
      await refresh();
      setMessage(
        "Email authorized. They can now claim their account at /register on the Admin or Accounts portal.",
      );
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Could not authorize email");
    }
  }

  async function remove(id: string) {
    setMessage(null);
    try {
      await apiFetch(`/api/v1/admin/allowlist/${id}`, { method: "DELETE" });
      await refresh();
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Delete failed");
    }
  }

  return (
    <div className="staff-page">
      <div>
        <p className="staff-kicker">Super Admin</p>
        <h1>Authorize staff emails</h1>
        <p className="staff-lead">
          Allowed domains: <code>@cyvoriq.in</code> and <code>@cyvoriq.com</code>.
        </p>
      </div>
      {message && <p className="staff-alert">{message}</p>}
      <form className="staff-form" onSubmit={add}>
        <div className="staff-form__grid">
          <label>
            Email
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@cyvoriq.in"
            />
          </label>
          <label>
            Desk
            <select
              value={adminKind}
              onChange={(e) => setAdminKind(e.target.value as "SUPER" | "TECH" | "ACCOUNTS")}
            >
              <option value="SUPER">SUPER</option>
              <option value="TECH">TECH (approvals)</option>
              <option value="ACCOUNTS">ACCOUNTS</option>
            </select>
          </label>
          <label className="staff-form__full">
            Notes
            <input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
        </div>
        <div className="staff-page__actions">
          <button className="staff-btn" type="submit">
            Authorize email
          </button>
        </div>
      </form>
      <div className="staff-table-wrap">
        <table className="staff-table">
          <thead>
            <tr>
              <th>Email</th>
              <th>Kind</th>
              <th>Claimed</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.email}</td>
                <td>{r.adminKind}</td>
                <td>{r.claimedAt ? new Date(r.claimedAt).toLocaleString() : "Waiting to register"}</td>
                <td>
                  <button
                    type="button"
                    className="staff-btn staff-btn--ghost"
                    onClick={() => void remove(r.id)}
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
