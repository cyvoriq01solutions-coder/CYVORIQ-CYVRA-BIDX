# Fix: Cloudflare monorepo deploy error (do this now)

## Why you saw the error

This repo is a **monorepo** (`apps/web` + `apps/api`).  
Cloudflare ran `npx wrangler deploy` at the **repo root**, so Wrangler said:

> application detection … root of a workspace … change your working directory …

**Fix:** Wrangler config now lives in `apps/web/wrangler.jsonc`.  
You must set Cloudflare **Root directory** to `apps/web`.

---

## What you do in Cloudflare (exact clicks)

### 1. Merge / wait for the fix PR

Merge the PR that moves `wrangler.jsonc` into `apps/web` (or wait until the agent says it is on `main`).

### 2. Open your Worker

1. Go to https://dash.cloudflare.com/0351f92a50425a40f695976175c7d3a6/workers-and-pages  
2. Open the Worker you just created (name may be `cyvoriq-web` or whatever Cloudflare named it).

### 3. Edit Build settings

Worker → **Settings** → **Build** (sometimes **Builds** → Configuration):

Set these **exactly** (copy-paste):

| Setting | Value |
|---|---|
| Production branch | `main` |
| **Root directory** | `apps/web` |
| **Build command** | `cd ../.. && npm install && npm run build --workspace=apps/web` |
| **Deploy command** | `npx wrangler deploy` |
| Non-production deploy | `npx wrangler versions upload` |

Notes:
- Spelling is **`wrangler`** (not `wranger`).
- Root directory **`apps/web`** is the important fix.
- Build command goes up to the repo root so npm workspaces / shared packages install correctly.

### 4. Build variable (required for register/login)

Same Build settings → **Variables and secrets** (build):

| Name | Value |
|---|---|
| `VITE_API_URL` | `https://cyvra-auction.onrender.com` |

No trailing slash.

### 5. Save → Retry deployment

1. Click **Save**.  
2. Go to **Deployments**.  
3. Click **Retry** on the failed build (or push a tiny commit to `main`).  
4. Wait for **Success**.

### 6. Quick checks after Success

1. Open the `*.workers.dev` URL Cloudflare shows.  
2. Open `/register` — page must load (not 404).  
3. Hard refresh `/register` — still OK.  
4. Then attach `cyvoriq.in` / `www` under **Custom Domains**.  
5. Create a test user on the live domain.

---

## If build still fails

Copy the **full red error** from the Cloudflare build log and send it.

Common mistakes:
- Root directory still empty / `/`
- Typo: `wranger` instead of `wrangler`
- Missing `VITE_API_URL` (site deploys but register fails)
- Build command still only `npm run build` without `cd ../.. && npm install …`
