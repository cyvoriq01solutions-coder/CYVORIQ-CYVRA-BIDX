# Applying Phase 1 schema to Neon

Your API on Render must use Neon `DATABASE_URL` (pooled) + `DIRECT_URL` (direct).

## Path A — Fresh Neon database (no tables yet)

On Render **Shell**:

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
