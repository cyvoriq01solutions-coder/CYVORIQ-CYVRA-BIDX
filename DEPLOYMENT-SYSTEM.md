# CYVORIQ Deployment System

**Goal:** Push code to GitHub → production updates automatically on:

| Layer | Platform | Live target |
|---|---|---|
| Frontend (SPA) | **Cloudflare Workers** (assets) | **https://cyvoriq.in** / **www** |
| API | **Render** | `https://cyvra-auction.onrender.com` |
| Database | **Neon** | Postgres (pooled + direct URLs) |
| Source of truth | **GitHub** | `cyvoriq01solutions-coder/Cyvra-auction-` |

**Cutover guide (beginner):** `CLOUDFLARE-YOUR-NEXT-STEPS.md`  
**Full migration plan:** `CLOUDFLARE-FRONTEND-MIGRATION-PLAN.md`

This document is the **operating system** for deploys. Follow it once to wire accounts, then every normal change is: commit → push → auto update.

---

## 1. How auto-update works (after one-time setup)

```text
  Developer / Cursor Agent
           │
           │  git push origin main
           ▼
       GitHub (main)
           │
           ├──► Cloudflare Workers Builds (wrangler.jsonc)
           │       npm install
           │       npm run build --workspace=apps/web
           │       npx wrangler deploy  →  apps/web/dist (SPA)
           │       custom domain: cyvoriq.in / www.cyvoriq.in
           │
           └──► Render build (Web Service)
                   npm install
                   npm run build          # shared + prisma generate + api + web
                   npm start              # API listens on PORT
                   uses Neon via DATABASE_URL / DIRECT_URL
```

**Neon does not “redeploy” on push.** Schema changes land when the API runs
`prisma migrate deploy` (see §5). Data stays in Neon continuously.

**Branch rule:** production = **`main`**. Feature work goes on `cursor/…`
branches → PR → merge to `main` → live update.

---

## 2. One-time wiring checklist (you do this in dashboards)

Use this as a fill-in form. Send answers back so the agent can verify.

### A. GitHub

- [ ] Repo: `https://github.com/cyvoriq01solutions-coder/Cyvra-auction-`
- [ ] Default branch: `main`
- [ ] Netlify + Render GitHub apps installed and allowed for this repo

### B. Neon (database)

1. Open [neon.tech](https://neon.tech) → your project (or create one named `cyvoriq` / `cyvra-bidx`).
2. Copy **two** connection strings:
   - **Pooled** (hostname contains `-pooler`) → `DATABASE_URL`
   - **Direct** (no `-pooler`) → `DIRECT_URL`
3. Keep them secret. Paste into Render only (not into GitHub commits).

**Fill in (do not paste secrets into chat if you prefer — say “set in Render”):**

| Item | Your value |
|---|---|
| Neon project name | ________________ |
| Neon region | ________________ |
| Pooled URL set in Render? | Yes / No |
| Direct URL set in Render? | Yes / No |

### C. Render (API)

1. [render.com](https://render.com) → **New → Web Service** → connect this GitHub repo  
   **or** open the existing service if you already created one.
2. Settings:

| Setting | Value |
|---|---|
| Runtime | Node |
| Branch | `main` |
| Build Command | `npm install --include=dev --no-audit --no-fund; npm run build` |
| Start Command | `npm start` |
| Auto-Deploy | **Yes** (On Commit) |

3. Environment variables:

| Key | Value |
|---|---|
| `DATABASE_URL` | Neon **pooled** URL |
| `DIRECT_URL` | Neon **direct** URL |
| `NODE_ENV` | `production` |
| `PORT` | `4000` (or leave Render’s `PORT` — app should read `process.env.PORT`) |
| `JWT_ACCESS_SECRET` | long random (`openssl rand -base64 48`) |
| `JWT_REFRESH_SECRET` | different long random |
| `JWT_ACCESS_TTL` | `15m` |
| `JWT_REFRESH_TTL_DAYS` | `30` |
| `CORS_ORIGIN` | `https://www.cyvoriq.in,https://cyvoriq.in` (comma-separated OK) |

4. After first successful deploy, open **Shell** and run once (or after new migrations):

```bash
npm run db:migrate:deploy --workspace=apps/api
```

5. Verify:

- `https://<YOUR-RENDER-HOST>/health`
- `https://<YOUR-RENDER-HOST>/health/db`

**Fill in:**

| Item | Your value |
|---|---|
| Render service name | ________________ |
| Render API public URL | `https://________________.onrender.com` |
| Auto-deploy from `main`? | Yes / No |
| `/health` returns OK? | Yes / No |
| `/health/db` returns OK? | Yes / No |

### D. Cloudflare Workers (frontend → cyvoriq.in)

**Beginner walkthrough:** `CLOUDFLARE-YOUR-NEXT-STEPS.md`

1. Cloudflare dashboard → Workers & Pages → Worker **`cyvra-auction`** (name must match `wrangler.jsonc`).
2. Connect GitHub repo; production branch **`main`**.
3. Build settings:

| Setting | Value |
|---|---|
| Root directory | `apps/web` |
| Build command | `cd ../.. && npm install && npm run build --workspace=apps/web` |
| Deploy command | `npx wrangler deploy` |
| Non-production | `npx wrangler versions upload` |

4. Build variable:

| Key | Value |
|---|---|
| `VITE_API_URL` | `https://cyvra-auction.onrender.com` (no trailing slash) |

5. Custom domains: `cyvoriq.in` and/or `www.cyvoriq.in` → Active + HTTPS.
6. After live smoke test (register/login), disable/delete the old **Netlify** site.

**Fill in:**

| Item | Your value |
|---|---|
| Worker name | `cyvra-auction` |
| First build SUCCESS? | Yes / No |
| `VITE_API_URL` set? | Yes / No |
| Custom domain Active? | Yes / No |
| Test register OK? | Yes / No |

---

### D-legacy. Netlify (do not use for new deploys)

`netlify.toml` remains only as rollback until Cloudflare is verified. Then delete it.
| Production branch | `main`? Yes / No |

### E. Close the CORS loop

Render `CORS_ORIGIN` must match the browser origin users actually use:

- Preferred: `https://www.cyvoriq.in`
- If people also open `https://cyvoriq.in`, either redirect that host to `www` in Netlify **or** extend the API to allow both origins.

After changing `CORS_ORIGIN`, Render redeploys; then hard-refresh the site and test register/login from the browser console (no CORS errors).

---

## 3. Day-to-day workflow (what you / the agent do)

```bash
# 1. Feature branch
git checkout -b cursor/short-description-3c0c

# 2. Develop, commit
git add -A
git commit -m "Describe the change"

# 3. Push branch + open PR (review)
git push -u origin HEAD

# 4. Merge PR into main  →  Netlify + Render auto-deploy
# 5. If Prisma schema changed: run migrate on Render Shell (or release command)
npm run db:migrate:deploy --workspace=apps/api

# 6. Smoke-test https://www.cyvoriq.in
```

**Preview deploys:** Netlify creates a preview URL for each PR. Use that to check UI before merging. Render PR previews are optional (paid / extra setup) — not required for V1.

---

## 4. Environment map (never commit secrets)

| Variable | Where set | Used by |
|---|---|---|
| `DATABASE_URL` | Render | API runtime (Neon pooled) |
| `DIRECT_URL` | Render | Prisma migrate |
| `JWT_*` | Render | Auth |
| `CORS_ORIGIN` | Render | Allow browser from Netlify domain |
| `VITE_API_URL` | Netlify | Built into the frontend at **build** time |
| Local `.env` | your machine only | Local `dev:api` / `dev:web` |

Template for local work: copy `.env.example` → `.env` at the **repo root**.

**Important:** changing `VITE_API_URL` on Netlify requires a **new Netlify deploy** (it is baked into the JS bundle).

---

## 5. Database migrations (Neon)

1. Locally (or in CI later): change `apps/api/prisma/schema.prisma`
2. Create migration: `npm run db:migrate --workspace=apps/api` (dev)
3. Commit the `prisma/migrations/**` folder
4. Push / merge to `main`
5. On Render Shell: `npm run db:migrate:deploy --workspace=apps/api`

Until migrations exist in git, first-time schema apply may need `prisma db push` once — prefer real migrations going forward.

---

## 6. Smoke test after every production deploy

1. Open **https://www.cyvoriq.in** — landing loads, logo visible  
2. `GET {VITE_API_URL}/health` → OK  
3. `GET {VITE_API_URL}/health/db` → OK (proves Neon)  
4. Register a test user from the UI (or temporary `/console`)  
5. Login works; no CORS errors in DevTools → Network  

If the UI loads but API calls fail:

| Symptom | Likely cause |
|---|---|
| `Failed to fetch` | Wrong/missing `VITE_API_URL`, or Render asleep/cold |
| CORS error | `CORS_ORIGIN` ≠ `https://www.cyvoriq.in` |
| `/health/db` fails | Bad `DATABASE_URL` or Neon project paused |
| Old UI after push | Netlify build failed — check Deploy log |

---

## 7. What is already in this repo for the system

| File | Role |
|---|---|
| `netlify.toml` | Frontend build + SPA fallback for React Router |
| `render.yaml` | Optional Docker/Blueprint path (Node Web Service is primary) |
| `.env.example` | Local env template (no secrets) |
| `.gitignore` | Keeps `.env`, `.netlify`, builds out of git |
| `.github/workflows/ci.yml` | Typecheck + build on PR/push (catch breaks before prod) |
| `package.json` scripts | `build`, `start`, `db:migrate:deploy` |

---

## 8. Account permissions the agent cannot create alone

Please confirm or provide (secrets can stay in dashboards):

1. **Netlify:** Is `www.cyvoriq.in` already connected to this GitHub repo? Site name/ID?  
2. **Render:** Exact API URL? Auto-deploy on `main` enabled?  
3. **Neon:** Project exists? Both URLs in Render env?  
4. **CORS:** Is `CORS_ORIGIN` already `https://www.cyvoriq.in`?  
5. **DNS:** Who hosts DNS for `cyvoriq.in` (GoDaddy, Cloudflare, etc.)?  
6. Prefer **merge-to-main auto-prod** only, or also staging subdomain later?

Once items 1–4 are Yes, the system is live: **any merge to `main` updates www.cyvoriq.in + API**.

---

## 9. Next step after this system is confirmed

Portal development (Landing / Home / Corporate / Admin + registration links) starts **on feature branches**, merged to `main` only when ready so production stays auto-updating and controlled.
