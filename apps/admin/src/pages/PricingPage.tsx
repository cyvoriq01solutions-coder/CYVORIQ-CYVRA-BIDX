import { useEffect, useState, type FormEvent } from "react";
import type {
  AddonPricingConfig,
  DeviceCategory,
  DeviceGrade,
  GradePriceRange,
} from "@cyvra/shared";
import { apiFetch, ApiClientError } from "@cyvra/staff-web";

/** Super & Tech Admin pricing console for CYVRA ERASE add-on rates and grade valuation matrix. */
export function PricingPage() {
  const [addons, setAddons] = useState<AddonPricingConfig[]>([]);
  const [grades, setGrades] = useState<GradePriceRange[]>([]);
  const [addonEdits, setAddonEdits] = useState<Record<string, { feeInr: string; active: boolean }>>({});
  const [gradeForm, setGradeForm] = useState({
    category: "LAPTOP" as DeviceCategory,
    grade: "A" as DeviceGrade,
    minPrice: "5000",
    maxPrice: "25000",
  });
  const [message, setMessage] = useState<string | null>(null);

  async function refresh() {
    const [a, g] = await Promise.all([
      apiFetch<AddonPricingConfig[]>("/api/v1/pricing/addons", {}, { auth: false }),
      apiFetch<GradePriceRange[]>("/api/v1/pricing/grades", {}, { auth: false }),
    ]);
    setAddons(a);
    setGrades(g);
    const nextEdits: Record<string, { feeInr: string; active: boolean }> = {};
    for (const row of a) {
      nextEdits[row.id] = { feeInr: row.feeInr, active: row.active };
    }
    setAddonEdits(nextEdits);
  }

  useEffect(() => {
    void refresh().catch((err) => setMessage(err instanceof Error ? err.message : "Load failed"));
  }, []);

  async function saveAddon(row: AddonPricingConfig) {
    setMessage(null);
    const edit = addonEdits[row.id];
    if (!edit) return;
    try {
      await apiFetch("/api/v1/pricing/addons", {
        method: "PUT",
        body: JSON.stringify({
          product: row.product,
          mode: row.mode,
          feeInr: Number(edit.feeInr),
          active: edit.active,
        }),
      });
      await refresh();
      setMessage(`Updated fee for ${row.title}.`);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Update failed");
    }
  }

  async function saveGrade(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    try {
      await apiFetch("/api/v1/pricing/grades", {
        method: "PUT",
        body: JSON.stringify({
          category: gradeForm.category,
          grade: gradeForm.grade,
          minPrice: Number(gradeForm.minPrice),
          maxPrice: Number(gradeForm.maxPrice),
        }),
      });
      await refresh();
      setMessage(`Saved valuation range for ${gradeForm.category} · ${gradeForm.grade}.`);
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : "Failed to save grade range");
    }
  }

  return (
    <div className="staff-page">
      <div>
        <p className="staff-kicker">Pricing &amp; Add-On Configuration</p>
        <h1>CYVRA ERASE fees &amp; grade matrix</h1>
        <p className="staff-lead">
          Configure seller add-on rates displayed inside the Amazon-style protection modal and edit
          default valuation bands across all 35 category × grade combinations.
        </p>
      </div>
      {message && <p className="staff-alert">{message}</p>}

      <section className="staff-form">
        <h2 style={{ margin: 0 }}>CYVRA ERASE - Laptops &amp; Mobile Add-On Pricing</h2>
        <div tabIndex={0} role="region" aria-label="CYVRA ERASE add-on rates" className="staff-table-wrap">
          <table className="staff-table">
            <thead>
              <tr>
                <th>Product &amp; Mode</th>
                <th>Portal Handoff</th>
                <th>Fee (INR)</th>
                <th>Active</th>
                <th>Save</th>
              </tr>
            </thead>
            <tbody>
              {addons.map((row) => {
                const edit = addonEdits[row.id] ?? { feeInr: row.feeInr, active: row.active };
                return (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.title}</strong>
                      <div style={{ fontSize: "0.78rem", opacity: 0.8 }}>{row.description}</div>
                    </td>
                    <td>
                      <code>{row.portalUrl}</code>
                    </td>
                    <td>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        style={{ width: "6rem" }}
                        value={edit.feeInr}
                        onChange={(e) =>
                          setAddonEdits((m) => ({
                            ...m,
                            [row.id]: { ...edit, feeInr: e.target.value },
                          }))
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        checked={edit.active}
                        onChange={(e) =>
                          setAddonEdits((m) => ({
                            ...m,
                            [row.id]: { ...edit, active: e.target.checked },
                          }))
                        }
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="staff-btn"
                        onClick={() => void saveAddon(row)}
                      >
                        Save
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <form className="staff-form" onSubmit={saveGrade}>
        <h2 style={{ margin: 0 }}>Edit Grade Price Range</h2>
        <div className="staff-form__grid">
          <label>
            Category
            <select
              value={gradeForm.category}
              onChange={(e) =>
                setGradeForm((f) => ({ ...f, category: e.target.value as DeviceCategory }))
              }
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
            Grade
            <select
              value={gradeForm.grade}
              onChange={(e) => setGradeForm((f) => ({ ...f, grade: e.target.value as DeviceGrade }))}
            >
              {(["A_PLUS", "A", "B", "C", "SCRAP"] as DeviceGrade[]).map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </label>
          <label>
            Min price (INR)
            <input
              required
              type="number"
              min="0"
              value={gradeForm.minPrice}
              onChange={(e) => setGradeForm((f) => ({ ...f, minPrice: e.target.value }))}
            />
          </label>
          <label>
            Max price (INR)
            <input
              required
              type="number"
              min="1"
              value={gradeForm.maxPrice}
              onChange={(e) => setGradeForm((f) => ({ ...f, maxPrice: e.target.value }))}
            />
          </label>
        </div>
        <div className="staff-page__actions">
          <button className="staff-btn" type="submit">
            Upsert grade band
          </button>
        </div>
      </form>

      <div tabIndex={0} role="region" aria-label="Grade valuation matrix" className="staff-table-wrap">
        <table className="staff-table">
          <thead>
            <tr>
              <th>Category</th>
              <th>Grade</th>
              <th>Min Price (INR)</th>
              <th>Max Price (INR)</th>
              <th>Edit</th>
            </tr>
          </thead>
          <tbody>
            {grades.map((g) => (
              <tr key={g.id}>
                <td>{g.category}</td>
                <td>{g.grade}</td>
                <td>₹{g.minPrice}</td>
                <td>₹{g.maxPrice}</td>
                <td>
                  <button
                    type="button"
                    className="staff-btn staff-btn--ghost"
                    onClick={() =>
                      setGradeForm({
                        category: g.category,
                        grade: g.grade,
                        minPrice: g.minPrice,
                        maxPrice: g.maxPrice,
                      })
                    }
                  >
                    Load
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
