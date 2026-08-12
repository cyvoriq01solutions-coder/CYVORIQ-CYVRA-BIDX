# Fresh Cloudflare setup (CYVORIQ frontend) — detailed beginner guide

Use this when you want a **clean, correct** Cloudflare frontend setup.

**Account:** https://dash.cloudflare.com/0351f92a50425a40f695976175c7d3a6/home  
**Repo:** `cyvoriq01solutions-coder/Cyvra-auction-`  
**Worker name (must match):** `cyvra-auction`  
**Config in repo:** `apps/web/wrangler.jsonc`  
**API (keep):** `https://cyvra-auction.onrender.com`  
**DB (keep):** Neon  

**Do not host the API on Cloudflare.** Only the website (Vite SPA) goes on Cloudflare.

---

## Before you start — mental model

```text
User browser
   │
   ├─► Cloudflare Worker (website files: HTML/JS/CSS)
   │      cyvoriq.in  /  www.cyvoriq.in
   │
   └─► Render API (create user, login, data)
          └──► Neon database
```

If the website is on Cloudflare but still points DNS to an old server (LiteSpeed/Netlify/hosting panel), register/login can break or you will see an old build.

---

## Part 0 — Clean up confusion (5 minutes)

### A. Decide: reuse existing Worker OR create new

You already created Worker **`cyvra-auction`** once. Prefer **reuse it**.

1. Open https://dash.cloudflare.com/0351f92a50425a40f695976175c7d3a6/workers-and-pages  
2. Look for Worker named **`cyvra-auction`**.  
3. If it exists → use Part 1 (configure existing).  
4. If it does not exist → use Part 2 (create new), then continue from Part 3.

### B. Check old Pages / old hosting

Also on Workers & Pages list, note any **Pages** project for cyvoriq.  
You can leave it for now, but **custom domains must end up on the Worker**, not on old Pages/hosting.

### C. Confirm API first

Open:

1. https://cyvra-auction.onrender.com/health → should be OK  
2. https://cyvra-auction.onrender.com/health/db → should be OK  

If these fail, stop and fix Render/Neon before Cloudflare.

### D. Confirm Render CORS

Render → your API service → **Environment** → `CORS_ORIGIN`:

```text
https://cyvoriq.in,https://www.cyvoriq.in
```

Also add the workers.dev URL temporarily if you will test there first:

```text
https://cyvoriq.in,https://www.cyvoriq.in,https://cyvra-auction.cyvoriq01solutions.workers.dev
```

Save and wait for Render redeploy.

---

## Part 1 — Configure the existing Worker (recommended)

Open Worker **`cyvra-auction`**.

### 1.1 Builds / Git connection

Go to **Settings → Builds** (or **Settings → Build**).

Confirm / set:

| Setting | Exact value |
|---|---|
| Git repository | `cyvoriq01solutions-coder/Cyvra-auction-` |
| Production branch | `main` |
| **Root directory** | **`apps/web`** |
| **Build command** | `cd ../.. && npm install && npm run build --workspace=apps/web` |
| **Deploy command** | `npx wrangler deploy` |
| Non-production deploy | `npx wrangler versions upload` |

Spelling must be **`wrangler`** (not `wranger`).

Save.

### 1.2 Build variable (required for user registration)

Still under Build settings → **Variables / Build variables**:

| Name | Value |
|---|---|
| `VITE_API_URL` | `https://cyvra-auction.onrender.com` |

No trailing slash.  
If you change this later, you must **rebuild** (it is baked into JS).

### 1.3 Trigger a clean deploy

1. Go to **Deployments**.  
2. Click **Retry** on latest build, **or** make any small commit to `main`.  
3. Wait until status = **Success**.  
4. Open the workers.dev URL shown (example):  
   https://cyvra-auction.cyvoriq01solutions.workers.dev  

Checks:

- Home page loads (not plain 404 text)  
- https://…workers.dev/register loads  
- Hard refresh on `/register` still works  

If workers.dev is **404**, the Worker deploy is not healthy — do not attach the domain yet. Copy the build log and fix first.

Jump to **Part 3** after workers.dev works.

---

## Part 2 — Create a brand-new Worker (only if missing)

1. Cloudflare → **Workers & Pages** → **Create**.  
2. Choose connect to **Git** (not “Hello World” only).  
3. GitHub account: `cyvoriq01solutions-coder`.  
4. Select repo: **`Cyvra-auction-`** → **Next**.  
5. Project / Worker name: **`cyvra-auction`**  
   - Must match `apps/web/wrangler.jsonc` → `"name": "cyvra-auction"`.  
6. Fill the **same Build settings table** as Part 1.1.  
7. Add build var `VITE_API_URL` as in Part 1.2.  
8. Deploy / Save and wait for Success.  
9. Test workers.dev as in Part 1.3.

Then continue to Part 3.

---

## Part 3 — Attach your real domain to the Worker (critical)

DNS can be “on Cloudflare” but still point to an **old LiteSpeed/hosting origin**.  
You must attach the domain **to this Worker**.

### 3.1 Add custom domains on the Worker

1. Open Worker **`cyvra-auction`**.  
2. Go to **Settings → Domains & Routes** (or **Triggers → Custom Domains**).  
3. **Add** Custom Domain:
   - `cyvoriq.in`
   - `www.cyvoriq.in`
4. Wait until both show **Active** (SSL ready).

If Cloudflare says the domain is already used by another project (Pages/old Worker):

1. Remove the custom domain from that old project first.  
2. Then add it to Worker `cyvra-auction`.

### 3.2 DNS records (if Cloudflare asks)

In **Websites** → `cyvoriq.in` → **DNS**:

Typical desired end state (Cloudflare manages Worker routes automatically when Custom Domain is added, but verify):

| Type | Name | Target / content | Proxy |
|---|---|---|---|
| Often auto | `cyvoriq.in` / `www` | Worker route / CF target | Proxied (orange cloud) |

**Do not** leave `www` / apex pointing at:

- Netlify (`*.netlify.app`)
- Old LiteSpeed / cPanel / hosting IP
- Random A records to an old VPS

If you still have old A/CNAME records to previous hosting, either:

- delete them after Worker custom domain is Active, or  
- replace them as Cloudflare’s Custom Domain UI instructs.

### 3.3 Canonical host (recommended)

Pick one primary:

- Preferred: `https://cyvoriq.in`  
  or `https://www.cyvoriq.in`

Keep **both** in Render `CORS_ORIGIN` if both are live.

Optional later: redirect www → apex (or reverse) with a Cloudflare Redirect Rule.

---

## Part 4 — Product smoke test (must pass)

On **https://cyvoriq.in** (or www):

1. Landing page shows current CYVORIQ branding.  
2. Open **/register**.  
3. Create an **Individual** test account.  
4. Should go to OTP / app flow — **not** “Failed to fetch”.  
5. **/login** with same account works.  
6. Hard refresh `/register`, `/login`, `/admin` — no blank 404 HTML from host.  
7. Optional staff: `/admin/register` only with `@cyvoriq.in` / `@cyvoriq.com`.

### If register fails

| Symptom | Cause | Fix |
|---|---|---|
| Failed to fetch | Missing/wrong `VITE_API_URL` or Render asleep | Set build var + Retry deploy; open `/health` |
| CORS error in DevTools | `CORS_ORIGIN` missing your exact site origin | Fix Render env (Part 0-D) |
| Old website / LiteSpeed headers | Domain not attached to Worker | Part 3 |
| workers.dev 404 | Bad/missing Worker deploy | Part 1 Retry + check build log |
| Deep link 404 | SPA config missing | Confirm `wrangler.jsonc` has `not_found_handling: single-page-application` |

---

## Part 5 — Turn off Netlify / old static host

Only after Part 4 passes on the real domain:

1. Netlify → stop auto-publish or delete old site.  
2. Remove any old hosting panel site that still serves files for cyvoriq.in.  
3. Tell the agent: “Cloudflare live, Netlify removed” → we delete `netlify.toml` from the repo.

**Never delete** Render or Neon.

---

## Part 6 — Day-2 workflow (how updates work)

After this setup is done:

1. Merge PR to **`main`**.  
2. Cloudflare Workers Builds runs automatically.  
3. Render also redeploys API from `main` (if auto-deploy on).  
4. Neon stays; run migrations only when schema changes (`db:migrate:deploy` on API).

No manual file upload to hosting panels.

---

## Exact copy-paste reference

### Build settings

```text
Root directory:
apps/web

Build command:
cd ../.. && npm install && npm run build --workspace=apps/web

Deploy command:
npx wrangler deploy

Non-production deploy:
npx wrangler versions upload
```

### Build variable

```text
VITE_API_URL=https://cyvra-auction.onrender.com
```

### Render CORS

```text
https://cyvoriq.in,https://www.cyvoriq.in,https://cyvra-auction.cyvoriq01solutions.workers.dev
```

### Repo file that must exist

`apps/web/wrangler.jsonc` with:

- `"name": "cyvra-auction"`
- `"workers_dev": true`
- `"preview_urls": true`
- `"assets.directory": "./dist"`
- `"assets.not_found_handling": "single-page-application"`

---

## Your checklist (print / reply with ticks)

```text
[ ] API /health and /health/db OK
[ ] Render CORS_ORIGIN includes cyvoriq.in (+ www)
[ ] Worker cyvra-auction exists
[ ] Root directory = apps/web
[ ] Build + deploy commands set as above
[ ] VITE_API_URL build var set
[ ] Latest Cloudflare build = Success
[ ] workers.dev home + /register work
[ ] Custom domains cyvoriq.in + www Active on Worker
[ ] DNS no longer points to LiteSpeed/Netlify origin
[ ] Live register + login works
[ ] Netlify / old host disabled
```

---

## What “done” looks like

- https://cyvoriq.in serves the SPA from Worker **`cyvra-auction`**
- https://cyvra-auction.cyvoriq01solutions.workers.dev also works (or intentionally disabled later)
- Creating a user hits Render + Neon successfully
- Pushing to `main` updates the site automatically
