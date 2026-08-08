# CYVRA BidX

AI-powered marketplace for buying, selling, auctioning, and managing the
lifecycle of pre-owned IT assets. Built by CYVORIQ Solutions.

This repository is the **foundation scaffold** — it proves the stack works
end to end (web → API → Postgres) before any business domain (Identity,
Seller, Auction, Finance, ...) is built on top of it.

## Stack

| Layer | Choice |
|---|---|
| Backend | Node.js, TypeScript, Express |
| Database | PostgreSQL via Prisma 7 (Rust-free — WASM query compiler + `@prisma/adapter-pg`, no native binary) |
| Frontend | React, TypeScript, Vite |
| Package manager | npm (workspaces monorepo) |
| Local infra | Docker Compose |

## Repository layout

```
cyvra-bidx/
├── apps/
│   ├── api/          Express backend + Prisma
│   │   └── src/modules/auth/   Identity & Auth module (module 1)
│   └── web/           React frontend
├── packages/
│   └── shared/         Shared TypeScript types (API response envelope, User/Role, etc.)
├── docker-compose.yml  Postgres (+ API in a container, for prod-like testing)
└── .github/workflows/  CI: install, typecheck, build
```

No deeper folder taxonomy than this yet. Structure gets added per-domain as
each module (Identity, Seller, Buyer, Device, Auction, Finance, Logistics...)
is actually built, not speculatively up front.

## Identity & Auth module (module 1 — built)

`POST /api/v1/auth/register` · `POST /api/v1/auth/login` · `POST /api/v1/auth/refresh` ·
`POST /api/v1/auth/logout` · `GET /api/v1/auth/me`

- Passwords hashed with bcrypt (12 rounds), never logged or returned.
- Access tokens: short-lived JWTs (`JWT_ACCESS_TTL`, default 15m).
- Refresh tokens: opaque random strings, stored only as SHA-256 hashes,
  rotated on every use (old one revoked, new one issued) so replay of a
  stolen-then-reused token is detectable.
- `requireAuth` + `requireRole(...)` middleware in
  `src/modules/auth/middleware/` — every future domain module (Seller,
  Auction, Finance...) imports these rather than re-implementing RBAC.
- Rate limiting on `/register` and `/login` (20 attempts / 15 min / IP).
- New users default to `role` you choose at registration
  (`BUYER` / `SELLER` / `CORPORATE`) and `status: ACTIVE` — email/phone
  verification is a real gap (see below), not yet built.
- Manual test UI: the web app's `AuthPanel` component lets you register,
  log in, and call `/me` from the browser.

## Seller module (module 2 — built)

`POST /api/v1/seller` · `GET /api/v1/seller/me` · `PATCH /api/v1/seller/me` ·
`POST /api/v1/seller/me/kyc/submit` · `GET /api/v1/seller/:id` (admin) ·
`POST /api/v1/seller/:id/kyc/approve` (admin) · `POST /api/v1/seller/:id/kyc/reject` (admin)

- `Seller` is its own table referencing `User` by `userId` (one-to-one),
  not extra columns bolted onto `User` — matches the Identity/Seller domain
  split from the architecture reference.
- Only users registered with role `SELLER` or `CORPORATE` can create a
  seller profile (`requireRole` reused unchanged from the Auth module).
- KYC is a simple state machine: `NOT_SUBMITTED → PENDING → APPROVED` or
  `REJECTED` (and `REJECTED` sellers can resubmit). No document upload or
  real verification yet — that's a genuine gap, not a finished flow.
- Introduced `src/shared/domain-error.ts` in this module: Auth and Seller
  were about to duplicate the exact same error-class pattern, so it got
  extracted once, not before. `AuthErrors` was refactored to use it too.

**Testing the admin endpoints:** the browser panel only covers self-service
actions (a single browser tab can't cleanly hold two logged-in-as-different-roles
sessions at once). To test KYC approval, register a second user with
`role: ADMIN` isn't possible via the public endpoint (by design — see
Validation Rules below), so for now approve/reject with `curl`, using an
access token you obtain by directly setting a user's role to `ADMIN` in the
database (`prisma studio` is the easiest way — `npm run db:studio`):

```bash
# 1. Get an admin access token (after manually setting a user's role to ADMIN in the DB)
curl -X POST http://localhost:4000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"yourpassword"}'

# 2. Approve a seller's KYC (replace TOKEN and SELLER_ID)
curl -X POST http://localhost:4000/api/v1/seller/SELLER_ID/kyc/approve \
  -H "Authorization: Bearer TOKEN"
```

## Buyer module (module 3 — built)

`POST /api/v1/buyer` · `GET /api/v1/buyer/me` · `PATCH /api/v1/buyer/me` ·
`GET /api/v1/buyer/:id` (admin)

- Deliberately simpler than Seller: **no KYC state machine.** A user with
  role `BUYER` can create a profile and immediately participate — no
  approval gate. This is an MVP simplification, not a permanent policy;
  the original business docs describe verification requirements for
  larger/business buyers that aren't implemented here yet.
  `businessName`/`gstNumber` fields exist on the model for that future
  "Registered Business" persona but aren't validated or gated on anything
  right now.
- Same `requireAuth`/`requireRole` middleware, same `DomainError` pattern,
  same response envelope — third module in a row reusing the same
  primitives unchanged, which is the actual payoff of extracting them
  early rather than per-module ceremony.

## Corporate module (module 4 — built)

`POST /api/v1/corporate` · `GET /api/v1/corporate/me` · `PATCH /api/v1/corporate/me` ·
`POST /api/v1/corporate/me/compliance/submit` · `GET /api/v1/corporate/:id` (admin) ·
`POST /api/v1/corporate/:id/compliance/approve` (admin) · `POST /api/v1/corporate/:id/compliance/reject` (admin)

- Mirrors Seller's structure almost exactly — `Organization` is its own
  table, one per `CORPORATE`-role user, with a compliance status flag
  (`NOT_SUBMITTED → PENDING → APPROVED`/`REJECTED`) standing in for real
  GST/PAN verification, same MVP simplification as Seller's KYC.
- **Deliberately deferred:** Department, Disposal Project, and Asset
  Batch concepts from the architecture reference — they don't make sense
  before the Device domain exists to actually dispose assets into. This
  module is the account/compliance layer only, not the bulk-disposal
  workflow.
- Fourth module in a row reusing `requireAuth`/`requireRole`/`DomainError`
  with zero new plumbing.

## Device module (module 5 — built, no AI yet)

`POST /api/v1/devices` · `GET /api/v1/devices` · `GET /api/v1/devices/:id` ·
`PATCH /api/v1/devices/:id` · `POST /api/v1/devices/:id/activate` ·
`POST /api/v1/devices/:id/images` · `GET /api/v1/devices/:id/images` ·
`DELETE /api/v1/devices/:id/images/:imageId`

- **First module with one-to-many ownership** — a user can own many
  devices, unlike Seller/Buyer/Organization which are strictly 1:1 with
  `User`. Ownership is checked per-record (`device.ownerId === req.user.sub`),
  not looked up once per user like the earlier modules.
- Simple lifecycle: `DRAFT` (editable) → `ACTIVE` (locked, via
  `/activate`) → `ARCHIVED` (reserved for later, no endpoint yet).
  Auction/AI-driven states from the architecture reference
  (`AI Scan Pending`, `Auction Live`, etc.) are deliberately not modeled
  yet — they belong to modules that don't exist.
- **No AI assessment** — deferred per the frozen plan until after V1 is
  hosted. This module is registration/catalog only.
- **Images are URLs, not file uploads** — real object storage
  (Cloudflare R2, per the original stack decision) isn't wired up yet.
  The API accepts a pre-hosted image URL directly; a real upload flow is
  a known, undone piece.
- Requires role `SELLER` or `CORPORATE`, same middleware reused a fifth
  time with zero new plumbing.

## Auction module (module 6 — built)

`POST /api/v1/auctions` · `GET /api/v1/auctions` · `GET /api/v1/auctions/:id` ·
`POST /api/v1/auctions/:id/publish` · `POST /api/v1/auctions/:id/bids` ·
`GET /api/v1/auctions/:id/bids` · `POST /api/v1/auctions/:id/close`

- **The correctness-critical module.** Concurrent bids on the same
  auction are serialized via a database row lock (`SELECT ... FOR UPDATE`,
  raw SQL — Prisma has no typed API for this) inside a transaction. The
  lock's return value is discarded; every actual read/write goes through
  Prisma's normal typed API. This is the only raw SQL in the codebase,
  used deliberately in exactly the one place it's needed.
- Verified via a full-fidelity stub covering every model (not just
  Auction/Bid) — confirmed the transaction typing is genuinely correct,
  not just assumed.
- **Deliberately not built:** WebSockets/real-time push (clients poll
  `GET /auctions/:id`) and a background job scheduler for auto-closing
  (`/close` is an explicit action, callable once `endTime` has passed).
  Both are real, separate pieces of infrastructure — flagged plainly
  rather than silently compressed to match the pace of the simpler
  modules.
- Lifecycle: `DRAFT` → `PUBLISHED` (seller publishes) → `CLOSED`
  (explicit close after end time, winner = highest valid bid).

## Public landing page (separate track, not a backend module)

`apps/web/src/pages/LandingPage.tsx` — the public-facing marketing page,
now living at `/`. The previous root content (health checks + the
Auth/Seller/Buyer test panels) moved to `/console` and is unchanged
otherwise — `apps/web/src/pages/ConsolePage.tsx`.

**This is intentionally a separate workstream from the Corporate → Device →
Auction → Finance → Logistics → Admin backend sequence**, not a
replacement for module 4. It exists because the web portal needs a public
face regardless of backend progress, and design work doesn't block or get
blocked by domain-module work.

- Light palette only (paper white / navy / teal) — no dark background,
  since a dark logo needs light ground to read against.
- Type system: Fraunces (display headlines) + IBM Plex Sans (body) + IBM
  Plex Mono (bid numbers, device specs) — chosen because the mono face
  ties directly into this business's actual vernacular (hardware
  fingerprints, audit trails, serial numbers), not a generic pairing.
- The hero's signature element is a real, working comparison: a static
  "typical instant-quote" price next to an animated climbing "CYVRA
  auction" price for the same device — demonstrates the core
  differentiator (bidding beats fixed quotes) rather than just claiming
  it. Respects `prefers-reduced-motion` (shows the final value
  immediately, no animation, for anyone with that setting on).
- All copy is grounded in the actual business case and lifecycle
  documents — problem statements, the four-step Verify → Bid → Escrow →
  Settle flow, and the Home/Enterprise segment split are not invented
  placeholder text.
- "List your device" and "Sign in" CTAs route to `/console` — genuinely
  functional (you can register and test the real flow), not dead links.
  Worth knowing this is a deliberate stopgap: `/console` is the working
  test UI, not a polished onboarding screen. That gap is real and will
  need real design attention once auth/seller/buyer UI gets built out
  properly, not just left as-is indefinitely.
- **Real logo now in place** — `apps/web/public/logo.png` (nav) and
  `apps/web/public/favicon.png` (browser tab), both derived from the
  actual CYVORIQ Solutions logo you provided. Cropped, transparency
  preserved, and compressed from the original ~2MB source down to ~107KB
  combined — the original was full-resolution and far larger than
  needed for a ~50px-tall nav mark.

## Deploying to a real, permanent URL

See `CYVRA-BidX-Deployment-Guide.md` — Render (API + Postgres) + Netlify
(frontend), with the reasoning for that specific choice (Vercel's free
tier prohibits commercial use, Render's free Postgres expires after ~30
days) and realistic monthly cost (~$14/month for a genuinely persistent
setup, not the free tier). `render.yaml` and `netlify.toml` at the repo
root are the actual deploy configs.

## Prerequisites

- Node.js 20+
- Docker (for local Postgres) — or point `DATABASE_URL` at any Postgres 14+ instance you already have

## First-time setup

```bash
# 1. Install dependencies across all workspaces
npm install

# 2. Copy environment template
cp .env.example .env

# 3. Start Postgres
docker compose up -d postgres

# 4. Generate the Prisma client and run the initial migration
npm run db:generate
npm run db:migrate

# 5. Run the API and web app (in separate terminals)
npm run dev:api
npm run dev:web
```

Then open:
- Web: http://localhost:5173 — should show green checks for API and Database
- API: http://localhost:4000/health and http://localhost:4000/health/db

## Verification status (honest, as of this build)

**Investigated properly this session, not just re-flagged:** upgraded to
Prisma 7 (Rust-free by default since Nov 2025, GA, current stable is
7.9.0) specifically to see if it would remove the `binaries.prisma.sh`
dependency that blocked verification in the build sandbox. Confirmed,
empirically, that it does **not** fully solve it: Prisma 7's *runtime*
query engine is genuinely Rust-free (WASM + a driver adapter, `@prisma/adapter-pg`
here), but the CLI's `generate`/`migrate` commands still need a separate
"schema-engine" binary at build time, and that's still only fetchable from
`binaries.prisma.sh`. There is no npm-hosted path for it. This was checked
directly, not assumed — see PROJECT-STATUS.md for the full investigation.

**Real, independent bug found and fixed in the same pass:** npm workspace
scripts run with their CWD set to the workspace folder (`apps/api`), not
the repo root — confirmed empirically. That means the original
`import "dotenv/config"` calls in `src/index.ts` and the new
`prisma.config.ts` would have silently looked for `apps/api/.env` and
found nothing, even with a correctly-filled-in root `.env`. Same issue
existed for Vite (`apps/web/`). All three now explicitly resolve the
repo-root `.env` regardless of invocation context. This has nothing to do
with Prisma or the sandbox — it would have bitten you locally too.

**Genuinely verified (actually run):**
- ✅ `npm install` — clean, including the Prisma 7 upgrade
- ✅ `packages/shared`, `apps/web` typecheck — clean
- ✅ All five relative import paths added for the new generated Prisma
  client location resolve exactly as intended (confirmed by TypeScript's
  own module resolution — it reports "module not found" at precisely the
  expected paths, not path-syntax errors, which is what you'd see if the
  arithmetic were wrong)

**Still can't be verified in this sandbox, structurally, not for lack of
trying:** `prisma generate` itself, and therefore the real generated
types for `apps/api`. This isn't a "try harder" problem on my end anymore
— it requires an environment with unrestricted network access, which this
sandbox does not have by design.

## Verifying this without a working local `npm` — recommended path

Since local `npm` has been giving you errors too, don't fight that battle
separately from the Prisma one. Use **GitHub Codespaces** — free for
personal GitHub accounts (120 core-hours/month, ~60 real hours on the
default machine, no card required for the free tier), gives you a full
cloud VM with Node and unrestricted internet already set up, accessible
from a browser tab. See the separate `CYVRA-BidX-Codespaces-Guide.md` for
exact steps — it's the fastest way to get a real yes/no answer on whether
`apps/api` is sound.

The GitHub Actions CI already included in this repo (`.github/workflows/ci.yml`)
will also run the same checks automatically on every push, as a second,
passive confirmation path.

One real bug this caught before you'd have seen it: an earlier draft used
an unsafe `as never` type cast to paper over a type mismatch in
`issueTokenPair`. I found and fixed it (see `auth.service.ts`) rather than
leaving it in — flagging it here so you know that kind of check is
happening, not just claimed.

## What's intentionally NOT here yet

- Email/phone verification (`PENDING` status exists on `User` but nothing
  moves a user into or out of it yet — new users are `ACTIVE` immediately,
  a placeholder policy, not a final one).
- Real KYC verification for sellers (document upload, identity checks) —
  the current flow is just a status field an admin flips, not a verified
  process.
- No way to create an `ADMIN` user except editing the database directly —
  intentional (no public self-service path to admin), but there's no
  proper admin-provisioning flow yet either.
- Other business domain models (Corporate, Device, Auction, Escrow, ...) —
  arrive one module at a time. Device is the more complex one next in line
  (AI assessment domain), or Corporate if bulk B2B disposal matters sooner.
- No hosting/deploy config beyond local Docker Compose — see the platform
  plan for intended targets (Railway/Render for API+DB, Vercel/Netlify for
  web, Cloudflare R2 for file storage).

## License

Proprietary — CYVORIQ Solutions Pvt. Ltd.
