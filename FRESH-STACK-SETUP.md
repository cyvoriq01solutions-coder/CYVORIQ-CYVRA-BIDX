# Fresh stack rebuild — Neon + Render + Netlify

**Goal:** Delete broken/old Render (and then Neon), create clean services, wire `www.cyvoriq.in`, then resume coding.

**Do this in order.** Do **not** delete Neon before the new Render is healthy, unless you already have a new Neon ready.

---

## Phase 0 — Prep (5 minutes)

1. Confirm GitHub repo: `https://github.com/cyvoriq01solutions-coder/Cyvra-auction-`
2. Confirm production branch is **`main`** (merge open PRs first if needed, especially API/migration work).
3. Keep a notepad ready for:
   - New Neon **pooled** `DATABASE_URL`
   - New Neon **direct** `DIRECT_URL`
   - New Render URL `https://….onrender.com`
4. Generate two secrets now (terminal or https://www.random.org):

```bash
openssl rand -base64 48
openssl rand -base64 48
```

Label them `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`.

---

## Phase 1 — Create NEW Neon (before Render)

### 1.1 Create project
1. Open https://console.neon.tech  
2. **New Project**
   - Name: `cyvoriq-bidx` (or similar)
   - Region: pick one close to you / to Render (e.g. Singapore / US East — stay consistent)
3. Create project.

### 1.2 Copy BOTH connection strings
In Neon → **Dashboard / Connection details**:

| Variable | Which string |
|---|---|
| `DATABASE_URL` | **Pooled** connection (host contains `-pooler`) |
| `DIRECT_URL` | **Direct** connection (no `-pooler`) |

Both need `?sslmode=require` (Neon usually includes this).

**Do not commit these to GitHub.**

### 1.3 (Optional) Delete OLD Neon later
Only after new Render + migrate/seed succeed.  
Old project: `rough-fire-01130684` — delete only when new stack is verified.

---

## Phase 2 — Delete OLD Render service

1. Open https://dashboard.render.com/web/srv-d9o58ij7uimc738lo4t0  
2. **Settings → Delete Web Service** (confirm)  
3. Wait until it disappears from the dashboard.

Why delete: the current service wakes but never becomes healthy (1hr loading = crash/misconfig). Clean start is faster than debugging a broken free-tier instance.

---

## Phase 3 — Create NEW Render Web Service

### 3.1 New → Web Service
1. https://dashboard.render.com → **New → Web Service**
2. Connect GitHub → select **`cyvoriq01solutions-coder/Cyvra-auction-`**
3. Settings:

| Field | Value |
|---|---|
| Name | `cyvra-auction` (or `cyvoriq-api`) |
| Region | Same region family as Neon if possible |
| Branch | **`main`** |
| Runtime | **Node** |
| Build Command | `npm install --include=dev --no-audit --no-fund; npm run build` |
| Start Command | `npm start` |
| Instance type | Free (or Starter if you want no sleep) |
| Auto-Deploy | **On Commit** |

**Do not click Create yet** — add env vars first (next step).

### 3.2 Environment variables (add before first deploy)

| Key | Value |
|---|---|
| `DATABASE_URL` | Neon **pooled** URL from Phase 1 |
| `DIRECT_URL` | Neon **direct** URL from Phase 1 |
| `NODE_ENV` | `production` |
| `JWT_ACCESS_SECRET` | secret #1 from Phase 0 |
| `JWT_REFRESH_SECRET` | secret #2 from Phase 0 |
| `JWT_ACCESS_TTL` | `15m` |
| `JWT_REFRESH_TTL_DAYS` | `30` |
| `CORS_ORIGIN` | `https://cyvoriq.in,https://www.cyvoriq.in` |

Notes:
- Do **not** hardcode `PORT=4000` unless you know you need it — Render injects `PORT`; our app already reads it.
- `CORS_ORIGIN` must match the real browser origin (`cyvoriq.in` is primary today).

### 3.3 Create / Deploy
Click **Create Web Service**. Wait for **Live** (green).

### 3.4 Copy public URL
Top of service page → e.g. `https://cyvra-auction.onrender.com`  
Test:

- `https://YOUR-HOST/health`
- `https://YOUR-HOST/health/db`

`/health` must return OK.  
`/health/db` must return OK (proves Neon).

If `/health` never loads → open **Logs** and paste errors to the team.

---

## Phase 4 — Apply database schema + seed (on new Neon)

Open Render → your new service → **Shell**:

### If this is a brand-new empty Neon (recommended):

```bash
npm run db:migrate:deploy --workspace=apps/api
npm run db:seed --workspace=apps/api
```

### If migrate fails because DB already has leftover tables:

```bash
cd apps/api
npx prisma db push
npx prisma migrate resolve --applied 20260809030100_phase1_home_user
cd ../..
npm run db:seed --workspace=apps/api
```

Verify again:

```text
GET /health/db
GET /api/v1/pricing/grades
```

`/pricing/grades` should return seeded Category × Grade rows after seed.

---

## Phase 5 — Wire Netlify → new Render

1. Netlify → cyvoriq site → **Environment variables**
2. Set:

| Key | Value |
|---|---|
| `VITE_API_URL` | `https://YOUR-HOST.onrender.com` (no trailing slash) |

3. **Deploys → Trigger deploy → Clear cache and deploy site**
4. Hard refresh https://cyvoriq.in/register  
5. DevTools → Network: register call must go to **Render**, not `localhost:4000`

---

## Phase 6 — Delete OLD Neon (only after Phase 5 works)

1. Register a test user on cyvoriq.in successfully  
2. Confirm `/health/db` OK on new Render  
3. Neon console → old project → **Delete project**

---

## Phase 7 — Smoke checklist

| Check | Expected |
|---|---|
| Render Logs | App listening, no crash loop |
| `/health` | OK |
| `/health/db` | OK |
| `/api/v1/pricing/grades` | JSON list after seed |
| cyvoriq.in register | Creates account (no Failed to fetch) |
| CORS | No browser CORS errors |

---

## Phase 8 — Resume coding (after stack is green)

Tell the team: **“stack ready”** with:

1. New Render URL  
2. `/health` + `/health/db` OK  
3. Netlify `VITE_API_URL` updated + cache-cleared deploy done  

Then we continue: landing redesign + full Home User journey UI.

---

## Common pitfalls

| Symptom | Fix |
|---|---|
| Render loads forever | Missing `DATABASE_URL` / crash in Logs |
| `/health` OK, `/health/db` fail | Wrong Neon URL or DB not reachable |
| Site Failed to fetch | Netlify still has no `VITE_API_URL` or old deploy cached |
| CORS error | `CORS_ORIGIN` missing `https://cyvoriq.in` |
| Free tier sleep | First request shows wake screen 30–120s — not 1 hour |

---

## Suggested working session cadence

Reply after each phase with **Done** or the error text:

1. Phase 1 Neon created (say “Neon ready” — don’t paste passwords)  
2. Phase 2 old Render deleted  
3. Phase 3 new Render live + `/health` OK  
4. Phase 4 migrate + seed done  
5. Phase 5 Netlify wired + register works  
6. Phase 6 old Neon deleted (optional)  
7. **stack ready** → resume building
