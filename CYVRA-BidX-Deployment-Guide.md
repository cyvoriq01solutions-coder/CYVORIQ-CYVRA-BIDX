# Deploying CYVRA BidX — Getting a Real, Permanent URL

> **Updated system for production:** use **`DEPLOYMENT-SYSTEM.md`** as the
> source of truth for GitHub → Render (API) + Neon (DB) → Netlify →
> **https://www.cyvoriq.in**. Fill **`DEPLOYMENT-ANSWERS.md`** once wiring
> is done. This older guide still explains the first-time account setup.

Everything so far has run in Codespaces or locally — which means it only
exists while you have a terminal open and both `dev:api` and `dev:web`
running. This guide gets it onto the actual internet, at a fixed URL,
running all the time, with nothing to start or forget.

**This directly solves the "I can't see it" class of problem** you've hit
a couple of times now — a deployed site has no terminals to forget, no
ports to mix up, no "did I run both commands" question. It's just there.

## The decision, and why

| Layer | Platform | Why |
|---|---|---|
| Frontend | **Netlify** | Its free tier explicitly allows commercial use. Vercel's free tier explicitly **prohibits** commercial use — and CYVRA BidX is a commercial marketplace, not a hobby project, so that's not a style preference, it rules Vercel out unless paying from day one. |
| API | **Render, free tier is fine** | Render's free web service tier (750 hrs/month, cold starts after 15 min idle) is genuinely workable for V1 — the free-tier problem is specifically the *database*, not the API service. |
| Database | **Neon, free tier** | Neon's free Postgres is a **permanent** tier, not a trial — no credit card, doesn't expire, unlike Render's free Postgres which is deleted after ~30 days. Standard Postgres connection string, so it drops straight into what's already built (`@prisma/adapter-pg` + `pg`) with zero code changes. |

**Updated honest cost: $0/month is genuinely viable now**, not just "sustainable costs money" as I said before — that was correct for Render-only, but Neon changes the calculation. Real trade-offs of staying fully free: both Render's API and Neon's database "cold start" after idling (a few hundred ms to low seconds on the first request after a quiet period), and Neon caps at 0.5GB storage / 100 compute-hours per month — generous for V1's actual traffic, but a real ceiling worth knowing about.

### Using Neon instead of Render's database

1. Sign up at [neon.tech](https://neon.tech) (no credit card needed).
2. Create a project. Neon's dashboard shows you **two** connection
   strings — copy both:
   - **Pooled** (hostname includes `-pooler`) — for the app's runtime
     queries.
   - **Direct** (no `-pooler` in the hostname, sometimes labeled
     "Direct connection" or `DIRECT_URL`) — for running migrations.
     Prisma 7 specifically requires this for CLI operations; running
     migrations through the pooled connection can fail or behave
     unexpectedly (this is Neon's own guidance, not a CYVRA-specific
     quirk).
3. In Render, set **both** environment variables:
   - `DATABASE_URL` → the pooled connection string
   - `DIRECT_URL` → the direct (unpooled) connection string

   Skip creating a Render database entirely — Neon replaces it.
4. Everything else in this guide (migration, verification) is identical
   — Neon speaks standard Postgres wire protocol, so nothing downstream
   needs to know or care that the database isn't Render's own.

---

## Part A — Deploy the API + Database to Render

**Note on which path this documents:** Render offers two ways to deploy
this repo — a Docker-based path (using `render.yaml` and
`apps/api/Dockerfile`) and a plain Node.js path (Render auto-detects
Node, runs `npm install` then `npm run build`, using this repo's root
`package.json` scripts directly). **This guide now documents the plain
Node.js path**, since that's what Render's "New → Web Service" flow uses
by default and what actually got used in practice. The Docker path still
works if you specifically choose "New → Blueprint", but isn't the primary
path documented here anymore.

### A1. Create a Render account

Go to [render.com](https://render.com), sign up (GitHub sign-in is
easiest — it'll also make connecting your repo a one-click step).

### A2. Create the web service

1. **New → Web Service**, connect your GitHub account, select your repo.
2. Render auto-detects Node.js. Confirm these settings (or set them if
   Render left them blank):
   - **Build Command:** `npm install; npm run build`
   - **Start Command:** `npm start`
3. **Do not click Create yet** — set the environment variables in A3
   first, since the app won't start correctly without `DATABASE_URL`.

### A3. Create the database and set environment variables

1. Get a database — **use Neon's free tier** (see "Using Neon instead
   of Render's database" above) and copy its **pooled** connection
   string. If you'd rather pay for Render's own Postgres instead, that
   still works too: **New → PostgreSQL**, create it, copy the **Internal
   Connection String** it shows you.
2. Back on your web service (Environment tab), add:

   | Key | Value |
   |---|---|
   | `DATABASE_URL` | your Neon **pooled** connection string (or Render Postgres's, if you went that route) from step 1 |
   | `DIRECT_URL` | your Neon **direct/unpooled** connection string — required for migrations to work correctly (see "Using Neon" above). If using Render's own Postgres instead of Neon, this can be the same value as `DATABASE_URL`. |
   | `NODE_ENV` | `production` |
   | `PORT` | `4000` |
   | `JWT_ACCESS_SECRET` | any long random string — generate one at [random.org/strings](https://www.random.org/strings/) or with `openssl rand -base64 48` if you have a terminal handy |
   | `JWT_REFRESH_SECRET` | a **different** long random string, same method |
   | `JWT_ACCESS_TTL` | `15m` |
   | `JWT_REFRESH_TTL_DAYS` | `30` |
   | `CORS_ORIGIN` | leave as `http://localhost:5173` for now — you'll update this in Part C once Netlify gives you a real URL |

3. Now deploy (or redeploy, if the service already exists).

**If you already have a Render web service from before this fix:** you
don't need to recreate it. Just push the corrected code (this package),
confirm the Environment tab has all the variables above, and trigger a
manual redeploy (**Manual Deploy → Deploy latest commit**).

### A4. Run the database migration

The database exists but has no tables yet. Open your web service →
**Shell** tab, and run:

```bash
npm run db:migrate:deploy --workspace=apps/api
```

This is the production-safe migration command (`prisma migrate deploy`)
— unlike `db:migrate` (`prisma migrate dev`), it doesn't prompt
interactively, which matters since there's no one there to answer a
prompt in a deployed environment.

### A5. Verify

Render gives your service a URL like `https://cyvra-bidx-api.onrender.com`
(check the top of the service's dashboard page for the exact one). Visit
`https://cyvra-bidx-api.onrender.com/health` and
`https://cyvra-bidx-api.onrender.com/health/db` — same checks as always,
same expected output as in `CYVRA-BidX-Expected-Results-Guide.md`.

**Write this URL down** — you need it in Part B.

---

## Part B — Deploy the frontend to Netlify

### B1. Create a Netlify account

Go to [netlify.com](https://netlify.com), sign up with GitHub.

### B2. Import the project

1. **Add new site → Import an existing project**.
2. Choose GitHub, select your `cyvra-bidx` repo.
3. Netlify detects `netlify.toml` at the root and pre-fills the build
   command and publish directory automatically. You shouldn't need to
   change anything here.

### B3. Set the API URL

Before deploying, add an environment variable:
- **Site settings → Environment variables → Add a variable**
- Key: `VITE_API_URL`
- Value: the Render URL from Part A5 (e.g. `https://cyvra-bidx-api.onrender.com`)

This is required — without it, the frontend defaults to
`http://localhost:4000`, which doesn't exist once deployed.

### B4. Deploy

Click **Deploy site**. Netlify gives you a URL like
`https://random-name-12345.netlify.app` (you can rename this later, or
add a real custom domain when you have one).

---

## Part C — Close the loop

Go back to Render, open `cyvra-bidx-api` → **Environment**, and update
`CORS_ORIGIN` to your actual Netlify URL from Part B4. Save — Render
redeploys automatically. Without this, the browser will block the
frontend from talking to the API (CORS is a browser security feature
that exists specifically to prevent this kind of cross-origin request
unless the server explicitly allows it).

---

## Verifying the live deployment

Open your Netlify URL in a browser. Run through the same checks as
`CYVRA-BidX-Expected-Results-Guide.md`, Part 2 and 3 — the landing page,
the logo, register/login, seller/buyer profiles. Everything should behave
identically to Codespaces, except now it's just... there, permanently, at
a real URL, with nothing running that you have to remember to start.

---

## What this doesn't cover yet

- **Custom domain** (e.g. `cyvra.co.in` instead of the free
  `*.netlify.app`/`*.onrender.com` URLs) — straightforward to add on both
  platforms once you have a domain, not covered here.
- **Auto-deploy on push** — both platforms do this by default once
  connected (every push to `main` triggers a new deploy), so this is
  actually already working, not a gap — just worth knowing it's on.
- **Staging/preview environments** — both platforms support this; not
  set up here to keep the first deploy simple.
- **Database backups** — Render's paid Postgres tier includes some
  backup capability; worth checking current specifics on their dashboard
  rather than assuming a number here, since this is exactly the kind of
  detail that shifts between plan tiers over time.
