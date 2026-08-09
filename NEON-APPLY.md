# Applying Phase 1 schema to Neon

Your API on Render must use Neon `DATABASE_URL` (pooled) + `DIRECT_URL` (direct).

**Where to run:** Render Shell (paid) **or GitHub Codespaces** (fine on Free Render). Migrations talk to Neon directly — they do not need Render Shell.

## Path A — Fresh Neon database (no tables yet)

In **GitHub Codespaces** (recommended if Render Shell is unavailable):

1. Open a Codespace on `main` (or the branch that has the Phase 1 migration).
2. Create `apps/api/.env` with the **same** two URLs you put on Render (no quotes):

```bash
# apps/api/.env  (do not commit)
DATABASE_URL="postgresql://…-pooler….neon.tech/neondb?sslmode=require"
DIRECT_URL="postgresql://….neon.tech/neondb?sslmode=require"
```

3. Install + migrate + seed:

```bash
npm install
npm run db:migrate:deploy --workspace=apps/api
npm run db:seed --workspace=apps/api
```

Or on Render **Shell** (if your plan includes it):

```bash
npm run db:migrate:deploy --workspace=apps/api
npm run db:seed --workspace=apps/api
```

## Path B — Neon already has older BidX tables (common)

Prisma has no migration history yet in older deploys. Sync schema, then mark migration applied:

```bash
cd apps/api
npx prisma db push
npx prisma migrate resolve --applied 20260809030100_phase1_home_user
cd ../..
npm run db:seed --workspace=apps/api
```

## Verify

```bash
curl https://YOUR-RENDER-HOST/health/db
curl https://YOUR-RENDER-HOST/api/v1/pricing/grades
```

`/api/v1/pricing/grades` should return default Category × Grade price ranges after seed.
