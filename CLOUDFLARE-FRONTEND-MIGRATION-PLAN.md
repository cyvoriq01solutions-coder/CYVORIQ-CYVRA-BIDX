# Cloudflare Frontend Migration Plan

**Objective:** Move the **frontend only** from Netlify to Cloudflare Workers (assets + Workers Builds). Keep **API on Render** and **database on Neon**. Remove Netlify from the production path.

**Cloudflare account (given):**  
https://dash.cloudflare.com/0351f92a50425a40f695976175c7d3a6/home

**Docs used:**
- [Workers Builds configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)
- [Workers Builds automatic PRs](https://developers.cloudflare.com/workers/ci-cd/builds/automatic-prs/)
- [React + Vite on Workers](https://developers.cloudflare.com/workers/framework-guides/web-apps/react/)

---

## 1. Present-stage inventory (what is running today)

| Layer | Platform | Status | Notes |
|---|---|---|---|
| Source / CI | **GitHub** | Running | Repo `cyvoriq01solutions-coder/Cyvra-auction-`, branch `main`. Workflow: `.github/workflows/ci.yml` (typecheck + `build:all`). |
| Frontend | **Netlify** (to replace) | Live historically on `cyvoriq.in` / `www.cyvoriq.in` | Config: `netlify.toml` → build `apps/web`, publish `apps/web/dist`, SPA fallback `/* → /index.html`. |
| Frontend (target) | **Cloudflare** | DNS already pointed at Cloudflare Pages/Workers | Must be reconfigured correctly (see §3). |
| API | **Render** | Running | `https://cyvra-auction.onrender.com`. Auto-deploy from `main`. CORS must allow cyvoriq origins. |
| Database | **Neon** | Running | `DATABASE_URL` (pooled) + `DIRECT_URL` (direct) on Render. Not redeployed on push. |
| Local / agent workspace | Codespaces / Cursor | Running | Local `npm run dev:web` + `dev:api`; not production hosting. |

### What the frontend actually is

- App: **Vite + React Router SPA** (`apps/web`)
- Output: static files in `apps/web/dist`
- Runtime API calls: `VITE_API_URL` (baked at **build** time) → Render
- **No server-side React / SSR today.** API stays on Render.

### Netlify coupling to remove later

| Artifact | Role |
|---|---|
| `netlify.toml` | Build + SPA redirect + security headers |
| Docs / env comments | `DEPLOYMENT-SYSTEM.md`, `FRESH-STACK-SETUP.md`, `PHASE1-GO-LIVE.md`, `.env.example`, `render.yaml` comments, etc. |
| Netlify dashboard site | Git deploy + `VITE_API_URL` + custom domain |

**Do not remove** Render, Neon, or GitHub CI as part of this migration.

---

## 2. Clarification: “static hosting was wrong”

For **this** codebase, serving the Vite build as **static assets** is the **correct** model.

What failed last time was almost certainly **wrong Cloudflare project settings**, not the idea of static assets:

| Failure mode | Symptom | Fix on Cloudflare Workers |
|---|---|---|
| No SPA fallback | Refresh on `/register`, `/admin`, `/console` → 404 | `assets.not_found_handling = "single-page-application"` |
| Wrong root / publish dir in monorepo | Empty site or wrong app | Root directory + build from repo root; assets = `apps/web/dist` |
| Missing `VITE_API_URL` at build | UI calls `localhost:4000` → “Failed to fetch” | Set **Build variable** `VITE_API_URL=https://cyvra-auction.onrender.com` |
| Classic Pages “static only” UI confusion | Misconfigured redirects / headers | Prefer **Workers + Assets** + Wrangler (recommended path) |
| DNS cutover before build worked | Domain live but broken app | Verify `*.workers.dev` / Pages preview URL first, then attach custom domain |

**Out of scope for this migration:** moving the Express API onto Workers. That would be a separate rewrite (Node APIs, Prisma, long-running patterns). Keep Render + Neon.

---

## 3. Target architecture

```text
  git push origin main
           │
           ▼
       GitHub (main)
           │
           ├──► Cloudflare Workers Builds
           │       build:  npm install && npm run build --workspace=apps/web
           │       deploy: npx wrangler deploy
           │       assets: apps/web/dist (SPA)
           │       domain: cyvoriq.in / www.cyvoriq.in
           │
           └──► Render (unchanged)
                   npm run build  →  npm start  (API)
                   Neon via DATABASE_URL / DIRECT_URL
```

| Layer | Platform after migration |
|---|---|
| Frontend | **Cloudflare Workers (static assets + SPA routing)** |
| API | **Render** (unchanged) |
| DB | **Neon** (unchanged) |
| CI checks | **GitHub Actions** (unchanged; optional later: Cloudflare preview status) |
| DNS / CDN | **Cloudflare** (already updated) |

---

## 4. Repo changes required (implementation phases)

### Phase A — Add Cloudflare Worker config (code)

Add Wrangler config at **repo root** (or under `apps/web` if we set Root directory accordingly). Recommended: **repo root** so monorepo install stays simple.

Minimal shape:

```jsonc
// wrangler.jsonc (proposed)
{
  "name": "cyvoriq-web",           // must match Worker name in dashboard
  "compatibility_date": "2026-08-12",
  "assets": {
    "directory": "./apps/web/dist",
    "not_found_handling": "single-page-application"
  }
}
```

Also:

- Add `wrangler` as a devDependency (root or `apps/web`)
- Add scripts, e.g. `"deploy:web": "npm run build:web && wrangler deploy"`
- Update `.gitignore`: `.wrangler`, `.dev.vars*`
- Optional: security headers via Wrangler / Transform Rules (replace Netlify `[[headers]]`)

**Do not** add a Worker `main` script unless we later need edge middleware. Assets-only Worker is enough for the SPA.

### Phase B — Connect Workers Builds (dashboard)

In Cloudflare dashboard → Workers & Pages → create/connect Worker `cyvoriq-web` → **Settings → Build**:

| Setting | Value |
|---|---|
| Git repository | `cyvoriq01solutions-coder/Cyvra-auction-` |
| Production branch | `main` |
| Root directory | `/` (repo root) |
| Build command | `npm install && npm run build --workspace=apps/web` |
| Deploy command | `npx wrangler deploy` |
| Non-production deploy | `npx wrangler versions upload` (preview versions) |
| Node | 20 (match `engines` / Netlify) |

**Build variables / secrets** (build-time only):

| Key | Value |
|---|---|
| `VITE_API_URL` | `https://cyvra-auction.onrender.com` (no trailing slash) |

Notes from Cloudflare docs:

- Saving build settings applies to the **next** build.
- If no Wrangler file exists, `npx wrangler deploy` can open an **automatic configuration PR** — merge it so builds do not run autoconfig twice.
- Prefer committing our own `wrangler.jsonc` (Phase A) so the autoconfig PR is unnecessary or minimal (name conflict PR only).

### Phase C — Custom domain (DNS already on Cloudflare)

1. Attach `www.cyvoriq.in` and/or `cyvoriq.in` to the Worker (Custom Domains).
2. Confirm HTTPS active.
3. Prefer one canonical host (redirect apex ↔ www) so CORS stays simple.

### Phase D — Keep Render CORS in sync

On Render, ensure:

```text
CORS_ORIGIN=https://cyvoriq.in,https://www.cyvoriq.in
```

If Cloudflare preview URLs must call the API during PR testing, either:

- temporarily allow specific `*.workers.dev` / preview hosts, or  
- point preview builds at a staging API, or  
- accept that previews are UI-only until merge.

### Phase E — Cut over and remove Netlify

Only after smoke tests pass on Cloudflare domain:

1. Disable Netlify auto-deploys / delete Netlify site.
2. Delete `netlify.toml`.
3. Rewrite deployment docs to Cloudflare (replace Netlify sections).
4. Update `.env.example`, `render.yaml` comments, `DEPLOYMENT-ANSWERS.md`.

---

## 5. Workers Builds ↔ Automatic PRs (how we use them)

| Cloudflare behavior | Our plan |
|---|---|
| **Configuration PR** when no Wrangler file | Prefer we add `wrangler.jsonc` ourselves; if CF opens a PR, review + merge once. |
| **Name conflict PR** if dashboard Worker name ≠ `name` in config | Keep Worker name = `cyvoriq-web` (or agree one name and stick to it). |
| Preview via `wrangler versions upload` | Enable non-production branch builds for PR verification. |

---

## 6. What stays unchanged

- `apps/api` on Render (Docker/Node path as today)
- Neon connection strings and migrations
- GitHub Actions CI
- Frontend code calling `import.meta.env.VITE_API_URL`
- Product / portal features (no UI redesign in this migration)

---

## 7. Risk checklist

| Risk | Mitigation |
|---|---|
| SPA deep links 404 | `not_found_handling: single-page-application` (mandatory) |
| API still localhost in prod bundle | Set `VITE_API_URL` as **build** var; trigger fresh deploy after change |
| CORS blocks browser | Render `CORS_ORIGIN` includes live Cloudflare hosts |
| Monorepo build fails on CF | Root = `/`, `npm install` at root, workspace build for `apps/web` |
| Double hosting (Netlify + CF) | Remove Netlify only after CF smoke pass |
| Autoconfig double-build slowness | Commit Wrangler config ASAP / merge CF config PR |
| Wrong product: classic Pages without SPA | Use Workers Assets + Wrangler, not a bare static bucket |

---

## 8. Verification (definition of done)

1. `git push` to `main` triggers Cloudflare Workers Build → success.
2. `https://www.cyvoriq.in` (or chosen canonical) serves the SPA.
3. Hard refresh on `/register`, `/login`, `/admin`, `/accounts` does **not** 404.
4. Register/login hits Render (`VITE_API_URL`), no “Failed to fetch” from localhost.
5. `GET https://cyvra-auction.onrender.com/health` and `/health/db` still OK.
6. Netlify no longer deploys this repo / site removed.
7. Docs describe Cloudflare + Render + Neon only.

---

## 9. Suggested execution order (team)

1. **Approve this plan** (architecture: CF frontend only; Render + Neon stay).
2. **Implement Phase A** in a PR (`wrangler.jsonc`, scripts, gitignore).
3. **Dashboard Phase B+C** (connect Git, build vars, custom domain) using account `0351f92a50425a40f695976175c7d3a6`.
4. **Smoke test** on Cloudflare URL before touching Netlify.
5. **Phase D** confirm CORS.
6. **Phase E** delete Netlify + update docs.
7. Optional later: Cloudflare preview comments on GitHub PRs; harden headers.

---

## 10. Fill-in (ops) — confirm before cutover

| Item | Value |
|---|---|
| Cloudflare account ID | `0351f92a50425a40f695976175c7d3a6` |
| Intended Worker name | `cyvoriq-web` (proposed) |
| Canonical domain | `https://cyvoriq.in` and/or `https://www.cyvoriq.in`? ________ |
| DNS already on Cloudflare? | Yes (stated) |
| Render API URL | `https://cyvra-auction.onrender.com` |
| `VITE_API_URL` for CF builds | same as above |
| Netlify site to delete after cutover | ________ |
| Who has Cloudflare admin access | ________ |

---

## Bottom line

- **Necessary now:** Wrangler SPA assets config + Workers Builds Git connection + build-time `VITE_API_URL` + SPA `not_found_handling` + domain on Worker + Netlify teardown + doc updates.
- **Not necessary:** moving API/DB to Cloudflare; rewriting the React app; keeping Netlify.
- **Correct hosting model:** static Vite assets on Cloudflare Workers (with SPA routing), API on Render, data on Neon.
