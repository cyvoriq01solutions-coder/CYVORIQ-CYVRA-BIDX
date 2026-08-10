# Fix Render deploy timeout (PR #14)

## What went wrong

Render **Timed out** on commit `d6a297d` (Admin portal merge).

Deploy ran ~19 minutes (08:34 → 08:53) then failed. The previous build stayed live (`0.2.0` without admin routes).

### Root cause

Root script was:

```bash
npm run build
# = shared + prisma generate + API + WEB (Vite)
```

Render only hosts the **API**. Netlify hosts the web app. Building `apps/web` on Render also copied/processed ~3MB hero PNGs and burned free-tier build minutes until timeout.

Admin code itself typechecks; this was a **build scope / time** failure, not a TypeScript compile error like earlier `@types/express` issues.

## Fix in repo

- `npm run build` → **API only** (`build:api`)
- `npm run build:all` → API + web (CI / local full check)
- Prisma config no longer hard-crashes when `DIRECT_URL` is briefly unset during generate

## What you must set on Render

**Build Command** (recommended):

```text
npm install --include=dev --no-audit --no-fund; npm run build
```

**Start Command:**

```text
npm start
```

Then **Manual Deploy → Deploy latest commit**.

## After live (admin migration)

```bash
# Codespaces with Neon URLs
npm run db:migrate:deploy --workspace=apps/api
npm run db:seed --workspace=apps/api
```

Verify:

```bash
curl https://cyvra-auction.onrender.com/
# should list "admin" in modules and version >= 0.3.0
```
