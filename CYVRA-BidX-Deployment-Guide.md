# Deploying CYVRA BidX — Getting a Real, Permanent URL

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
| API + Database | **Render, paid Starter tier** | Render has a free tier, but its free Postgres database **expires and gets deleted after about 30 days** — fine for a demo, not for something meant to be "sustainable." The paid Starter tier keeps both the API and database always-on with a real, permanent database. |

**Honest cost:** roughly **$14/month** (Render: ~$7 for the API service +
~$7 for Postgres) + **$0/month** (Netlify free tier, commercial use
allowed). "Sustainable" and "free" aren't both fully true here — this is
the real number, not a rounded-down one.

---

## Part A — Deploy the API + Database to Render

### A1. Create a Render account

Go to [render.com](https://render.com), sign up (GitHub sign-in is
easiest — it'll also make connecting your repo a one-click step).

### A2. Deploy using the included Blueprint

This repo includes `render.yaml` at the root, which describes both the
API service and the database in one file.

1. In the Render dashboard, click **New → Blueprint**.
2. Connect your GitHub account if prompted, then select your
   `cyvra-bidx` repository.
3. Render reads `render.yaml` and shows you a preview: one web service
   (`cyvra-bidx-api`) and one database (`cyvra-bidx-db`).
4. Click **Apply**. Render provisions both — this takes a few minutes
   the first time (it's building your Dockerfile).

**If Render's blueprint UI has changed since this was written** (these
things do shift), the fallback is doing it manually: **New → Web
Service**, connect the repo, choose **Docker** as the runtime, set the
Dockerfile path to `apps/api/Dockerfile`, and separately **New →
PostgreSQL** for the database — then wire the database's connection
string into the web service's `DATABASE_URL` environment variable
yourself.

### A3. Set the one manual environment variable

`render.yaml` auto-generates your JWT secrets and wires up the database
connection automatically, but `CORS_ORIGIN` is deliberately left for you
to set by hand (it doesn't exist yet at this point — you'll get it in
Part B). For now, leave it blank or set it to `http://localhost:5173`;
you'll update it in Part C.

### A4. Run the database migration

The database exists but has no tables yet. In the Render dashboard, open
your `cyvra-bidx-api` service → **Shell** tab, and run:

```bash
npm run db:migrate:deploy --workspace=apps/api
```

This is the production-safe migration command (`prisma migrate deploy`)
— unlike `db:migrate` (`prisma migrate dev`), it doesn't prompt
interactively, which matters since there's no one there to answer a
prompt in a deployed environment.

### A5. Verify

Render gives your service a URL like `https://cyvra-bidx-api.onrender.com`.
Visit `https://cyvra-bidx-api.onrender.com/health` and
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
