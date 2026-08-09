# Phase 1 go-live checklist (post-Render)

API is live: `https://cyvra-auction.onrender.com`  
`/health` and `/health/db` should return ok.

## 1. Apply Neon schema + seed (Render Shell)

Fresh Neon (recommended for this rebuild):

```bash
npm run db:migrate:deploy --workspace=apps/api
npm run db:seed --workspace=apps/api
```

Verify:

```bash
curl https://cyvra-auction.onrender.com/api/v1/pricing/grades
```

Should return Category × Grade rows (not `INTERNAL_ERROR`).

## 2. Netlify frontend → live API

Site: Netlify → Environment variables

| Key | Value |
|---|---|
| `VITE_API_URL` | `https://cyvra-auction.onrender.com` |

Then **Deploys → Clear cache and deploy site**.

Confirm register/login on `https://cyvoriq.in` no longer hits `localhost:4000`.

## 3. Bootstrap first Admin (optional)

See `ADMIN-BOOTSTRAP.md` after schema is applied.

## 4. Phase 1 product success path

Frozen in `HOME-USER-PHASE1.md`:

Landing → Register Individual → OTP stub (`000000` or issued code) → KYC → Admin approve → Add device → Tools placeholders → Upload audit PDF + photo/video → Submit verification → Admin authorize (grade + price range) → Seller sees grade/range → list auction.
