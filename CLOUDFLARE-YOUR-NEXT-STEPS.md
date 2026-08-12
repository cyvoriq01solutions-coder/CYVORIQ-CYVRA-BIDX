# Your next steps (Cloudflare cutover) — beginner checklist

**Full fresh setup (recommended now):** [`docs/CLOUDFLARE-FRESH-SETUP.md`](./docs/CLOUDFLARE-FRESH-SETUP.md)

You do **dashboard work**. Wrangler config lives at **`apps/web/wrangler.jsonc`** (monorepo).
Follow these steps **in order**. Do not skip.

If deploy failed with “root of a workspace”, jump to **`docs/CLOUDFLARE-MONOREPO-FIX.md`**.

**Your Cloudflare home:**  
https://dash.cloudflare.com/0351f92a50425a40f695976175c7d3a6/home

**What stays as-is (do not delete):**
- GitHub repo
- Render API (`https://cyvra-auction.onrender.com`)
- Neon database

**What you are replacing:** Netlify as the frontend host.

---

## Step 1 — Confirm the API is healthy (2 minutes)

Open these in a browser (or ask someone to):

1. https://cyvra-auction.onrender.com/health  
2. https://cyvra-auction.onrender.com/health/db  

Both should look OK / healthy.  
If not: fix Render + Neon first. Frontend cutover will fail registration until the API works.

---

## Step 2 — Confirm Render CORS (required for user registration)

1. Open https://dashboard.render.com → your service **cyvra-auction** (or current name).
2. Go to **Environment**.
3. Find `CORS_ORIGIN`.
4. Set it exactly to:

```text
https://cyvoriq.in,https://www.cyvoriq.in
```

5. Save. Wait for Render to redeploy (1–3 minutes on free tier; may be slow to wake).

Without this, the site loads but **Create account / login shows “Failed to fetch”**.

---

## Step 3 — Create / open the Cloudflare Worker for the website

1. Open your Cloudflare dashboard (link above).
2. Go to **Workers & Pages**.
3. Click **Create** → choose **Worker** (or open existing if you already created one for cyvoriq).
4. Name it exactly: **`cyvra-auction`**  
   (must match `name` in `apps/web/wrangler.jsonc`).

If you already created a **Pages** project earlier: you can either  
- connect this same Git repo as a **Worker with assets** (preferred — matches our config), or  
- keep using Pages but then you must set SPA fallback + correct build/publish dirs yourself.  
**Prefer Worker named `cyvra-auction` + Workers Builds** so the repo config is the source of truth.

---

## Step 4 — Connect GitHub (Workers Builds)

On the Worker → **Settings** → **Build** (or **Builds**):

| Setting | What to enter |
|---|---|
| Git account | Your GitHub (authorize Cloudflare if asked) |
| Repository | `cyvoriq01solutions-coder/Cyvra-auction-` |
| Production branch | `main` |
| **Root directory** | **`apps/web`** (required — this is a monorepo) |
| **Build command** | `cd ../.. && npm install && npm run build --workspace=apps/web` |
| **Deploy command** | `npx wrangler deploy` |
| Non-production deploy | `npx wrangler versions upload` |

**Important:** spelling is `wrangler` (not `wranger`).  
Config file path in repo: `apps/web/wrangler.jsonc`.

If you already hit the “root of a workspace” error, see **`docs/CLOUDFLARE-MONOREPO-FIX.md`**, change Root directory to `apps/web`, Save, then **Retry** the failed deployment.

Save.

If Cloudflare asks to install a GitHub app: **Allow** access to this repo.

---

## Step 5 — Add the build variable (critical)

Still under the Worker → **Settings** → **Build** → **Build variables and secrets**  
(or Variables that apply to **builds** — not only runtime):

| Name | Value |
|---|---|
| `VITE_API_URL` | `https://cyvra-auction.onrender.com` |

No trailing slash.  
This is baked into the JavaScript when Cloudflare builds.  
If missing, registration tries `localhost` and fails.

After changing this variable, trigger a **new deploy** (Retry build or push a tiny commit).

---

## Step 6 — First deploy from `main`

1. Merge the PR that adds `wrangler.jsonc` into `main` (if not merged yet).
2. Or click **Retry deployment** / push any commit to `main`.
3. Open **Deployments / Builds** and wait until **Success**.
4. Open the Workers preview URL Cloudflare shows (often `*.workers.dev`).

Check:

- Landing page loads  
- Open https://YOUR-PREVIEW/register — page loads (not 404)  
- Hard refresh on `/register` still works  

If build fails: copy the build log error and send it to the team/agent.

---

## Step 7 — Attach your real domain

DNS is already on Cloudflare. Now attach the domain to **this Worker**:

1. Worker → **Settings** → **Domains & Routes** (or **Custom Domains**).
2. Add:
   - `www.cyvoriq.in`
   - `cyvoriq.in` (apex)
3. Wait until status is **Active** and HTTPS is ready.

Pick one primary site people should use (recommend **`https://cyvoriq.in`** or **`https://www.cyvoriq.in`**).  
Both must stay in Render `CORS_ORIGIN` if both are used.

---

## Step 8 — Smoke test the real product (do not skip)

On **https://cyvoriq.in** (or www — your canonical):

1. Landing loads, logo visible.  
2. Go to **/register**.  
3. Create an **Individual** test account (use a real email you control).  
4. You should land on OTP / home flow — **not** “Failed to fetch”.  
5. Log out → **/login** with same account.  
6. Hard refresh on `/register`, `/login`, `/admin` — no blank 404.  
7. Optional: `/admin/register` only with `@cyvoriq.in` / `@cyvoriq.com` email.

If register fails:

| Symptom | Likely cause | Fix |
|---|---|---|
| Failed to fetch | Wrong/missing `VITE_API_URL` or Render asleep | Rebuild with Step 5; wake Render `/health` |
| CORS error in browser console | `CORS_ORIGIN` wrong | Step 2 |
| 404 on refresh | SPA setting missing | Confirm `wrangler.jsonc` deployed |
| Build never runs | Git not connected | Step 4 |

---

## Step 9 — Turn off Netlify (only after Step 8 passes)

1. Open Netlify → your old cyvoriq site.  
2. **Stop auto-publishing** or **Delete site**.  
3. Tell the agent: “Netlify removed — delete `netlify.toml` from repo.”

Do **not** delete Render or Neon.

---

## Step 10 — Tell the agent what you finished

Reply with a short checklist:

```text
[ ] API /health and /health/db OK
[ ] CORS_ORIGIN set on Render
[ ] Worker cyvra-auction created
[ ] GitHub connected + first build SUCCESS
[ ] VITE_API_URL set
[ ] Domain Active on Worker
[ ] Test user register + login OK on live domain
[ ] Netlify disabled
```

Anything unchecked = still pending on your side.

---

## Mental model (simple)

```text
Browser  →  Cloudflare (website files)  →  user sees pages
Browser  →  Render (API)                →  create user, login, data
Render   →  Neon (database)             →  stores users
```

You only host the **website files** on Cloudflare.  
Account creation still happens on **Render + Neon**. Both must be healthy.

---

## What the agent already did in code

- `wrangler.jsonc` — SPA assets from `apps/web/dist`
- npm scripts `deploy:web` / `cf:preview`
- Beginner + migration docs
- Gitignore for `.wrangler`

What the agent **cannot** do for you: click Cloudflare/Render dashboards, authorize GitHub to Cloudflare, or set production secrets in your accounts.
