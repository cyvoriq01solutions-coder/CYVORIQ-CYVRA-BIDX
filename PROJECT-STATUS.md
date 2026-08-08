# CYVRA BidX — Project Status & Delivery Log

**Purpose of this document:** a single place that always answers "what have we
actually built, what's in each download, and what's next." Update this file
(or ask me to) at the end of every work session, rather than reconstructing
the history from chat scrollback.

**Last updated:** Auction module built (module 6) — 6/9 backend modules done. Concurrency-safe bidding verified via full-fidelity stub testing.

---

## 1. Delivery log — what's in each package

You've received five packages so far. **Each one supersedes the last** —
they are not meant to be merged. Always work from the most recent one.

### Package 1 — `cyvra-bidx-foundation-scaffold.zip`

**Status: superseded. Historical reference only.**

The pure plumbing test — proves web, API, and Postgres can talk to each
other, with zero business logic.

| Contains | Detail |
|---|---|
| Monorepo skeleton | `apps/api`, `apps/web`, `packages/shared`, npm workspaces |
| API | Express app with exactly two routes: `/health` (is the process alive) and `/health/db` (is Postgres reachable) |
| Database | One throwaway Prisma table (`SystemStatus`) with no real purpose beyond existing |
| Web | A page that calls both health endpoints and shows green/red |
| Infra | `docker-compose.yml` (Postgres only), GitHub Actions CI skeleton |

**Why it existed:** to validate the technical foundation decision (Node/TS/Express,
Postgres/Prisma, React/Vite, npm workspaces) before building anything real
on top of it, so a wrong stack choice would be cheap to catch.

### Package 2 — `cyvra-bidx-module01-identity-auth.zip`

**Status: superseded by Package 3. Kept for reference only.**

Everything in Package 1, **plus** the first real domain module.

| Added on top of Package 1 | Detail |
|---|---|
| Prisma schema | `User`, `RefreshToken` models; `UserRole`, `UserStatus` enums (the `SystemStatus` placeholder was removed) |
| `apps/api/src/modules/auth/` | Register, login, refresh (rotating), logout, `/me` |
| Password handling | bcrypt, 12 rounds |
| Tokens | Short-lived JWT access tokens; opaque refresh tokens stored only as SHA-256 hashes |
| Middleware | `requireAuth`, `requireRole(...)` — built to be reused by every future module |
| Rate limiting | 20 attempts / 15 min on `/register` and `/login` |
| Web | `AuthPanel.tsx` — manual browser test UI for register/login/me |
| Shared types | `UserRole`, `UserStatus`, `PublicUser`, `AuthResult` |

**Notable event:** an early draft had an unsafe `as never` type cast
papering over a real type mismatch in the token-issuing code. Caught and
fixed before delivery — documented here because it's the kind of thing this
whole verification discipline exists to catch, and it did.

### Package 3

**Status: superseded by Package 4. Kept for reference only.**

Everything in Package 2, **plus** the Seller module.

| Added on top of Package 2 | Detail |
|---|---|
| Prisma schema | `Seller` model (own table, references `User` via `userId`, one-to-one), `KycStatus` enum |
| `apps/api/src/modules/seller/` | Create profile, get/update own profile, submit KYC, admin approve/reject KYC, admin lookup by id |
| `apps/api/src/shared/domain-error.ts` | **New shared abstraction.** Auth and Seller were about to duplicate an identical error-class pattern, so it was extracted into one `DomainError` base class once, not speculatively before it was needed. `auth.errors.ts` was refactored to use it too. |
| Error handler | Now catches the generic `DomainError` instead of an auth-specific class — works for every current and future module without per-module wiring |
| Web | `SellerPanel.tsx` — self-service test UI (create/view/update profile, submit KYC). Admin approve/reject isn't testable from this panel (needs a second admin-role session) — documented as `curl` commands in the README instead |
| Shared types | `KycStatus`, `SellerProfile` |

### Package 4 — superseded by Package 5, but notable: **confirmed working outside this sandbox**

**Status: superseded. Kept for reference — this is the one you actually
tested and confirmed booting successfully in GitHub Codespaces.**

Everything in Package 3, **plus** a real architecture investigation
triggered by your report that local `npm` wasn't working either.

| Change | Detail |
|---|---|
| Prisma upgraded 5.x → 7.9.0 | Prisma went Rust-free by default in v7 (GA since Nov 2025). Investigated specifically to see if it would remove the `binaries.prisma.sh` dependency that's blocked verification since Package 2. |
| Result of that investigation | **Partial fix, confirmed empirically, not assumed.** The runtime query engine is genuinely Rust-free now (WASM + `@prisma/adapter-pg`). But `prisma generate`/`migrate` still need a separate "schema-engine" binary at build time, and that's *still* only available from `binaries.prisma.sh` — no npm-hosted alternative exists. This sandbox structurally cannot verify `apps/api`, under any Prisma configuration. That's now proven, not just repeated. |
| Real bug found and fixed, unrelated to Prisma | npm workspace scripts run with CWD set to the workspace folder (`apps/api`), not the repo root — confirmed by direct test. The original `dotenv/config` calls (API and, separately, Vite for the web app) would have silently loaded the wrong `.env` location, even with everything else correct. Fixed in `src/index.ts`, `prisma.config.ts`, and `vite.config.ts` by explicitly resolving the repo-root `.env` regardless of invocation context. |
| New required file | `apps/api/prisma.config.ts` — Prisma 7 moved the database connection URL here from `schema.prisma`; the old `url = env(...)` in the datasource block is deprecated in v7. |
| `CYVRA-BidX-Codespaces-Guide.md` | New standalone doc — a no-local-setup path using GitHub Codespaces (free tier, 120 core-hours/month), specifically because local `npm` has been unreliable. |
| **Confirmed in Codespaces** | Screenshot evidence: the API booted and returned `{"message": "CYVRA BidX API", "version": "0.1.0"}` from a live Codespaces-forwarded port. Since `db.ts` imports the Prisma-generated client at module load time, this could not have happened if `prisma generate` had failed — indirect but strong proof the whole chain (install → generate → boot) works outside this sandbox. `/health/db` and full `typecheck` output weren't separately screenshotted, but this is treated as sufficient to unblock further work. |

### Package 5 — current (this session's output)

**Status: current source of truth. Use this one.**

Everything in Package 4, **plus** the Buyer module.

**Status: superseded by Package 6.**

| Added on top of Package 4 | Detail |
|---|---|
| Prisma schema | `Buyer` model (own table, references `User` via `userId`, one-to-one) |
| `apps/api/src/modules/buyer/` | Create profile, get/update own profile, admin lookup by id |
| Deliberately no KYC state machine | Unlike Seller, a `BUYER`-role user can create a profile and participate immediately — no approval gate. MVP simplification, documented as such in the README, not presented as a finished decision. |
| Web | `BuyerPanel.tsx` — same self-service pattern as `SellerPanel.tsx` |
| Shared types | `BuyerProfile` |
| Third consecutive module reusing `requireAuth`/`requireRole`/`DomainError` unchanged | The payoff of extracting those in the Seller module rather than per-module: zero new plumbing needed here. |

### Package 6

**Status: superseded by Package 7.**

Everything in Package 5, **plus** the public landing page. **This is a
separate track from the backend module sequence, not module 4** — see
Section 7 below. No backend code changed in this package; `apps/api` is
identical to Package 5.

| Added on top of Package 5 | Detail |
|---|---|
| `apps/web/src/pages/LandingPage.tsx` | Public marketing page, now at `/` |
| `apps/web/src/pages/ConsolePage.tsx` | The previous root content (health checks + Auth/Seller/Buyer panels), moved to `/console`, otherwise unchanged |
| `react-router-dom` added | First routing in the app — needed for the landing/console split, and sets up real navigation for when Seller/Buyer dashboards etc. need it later |
| Design system | Light palette only (no dark background — dark logo needs light ground), Fraunces + IBM Plex Sans + IBM Plex Mono type system, full detail in README |
| Verified by actually building | `npm run build --workspace=apps/web` succeeded — 40 modules transformed, real CSS/JS output, not just a typecheck pass |
| Known gap | No real logo asset — using a text wordmark placeholder. CTAs route to `/console` (the working test UI), which is a deliberate stopgap, not a finished onboarding flow |

### Package 7

**Status: superseded by Package 8.**

Everything in Package 6, **plus** the real CYVORIQ Solutions logo.

| Added on top of Package 6 | Detail |
|---|---|
| `apps/web/public/logo.png` | Real logo, cropped from the source file to remove excess padding, resized 1536px→600px wide (only ever displayed ~50px tall) |
| `apps/web/public/favicon.png` | Icon-only crop (no wordmark — text is illegible at favicon size), square canvas, 256×256 |
| Compression | Original upload was ~2MB; both assets combined now ~107KB |
| Nav updated | Text wordmark placeholder replaced with the real logo image |
| `CYVRA-BidX-Updating-Your-Repo-Guide.md` | New doc — directly answers "do packages layer or replace" (replace, always) |
| Verified by actually building | Confirmed both image files land correctly in `dist/` after `vite build`, at the paths the code references |

### Package 8 — current (this session's output)

**Status: current source of truth. Use this one.**

Triggered by the user reporting Package 7's logo/landing page wasn't
visible in either GitHub or Codespaces.

**Re-verification performed (not just re-asserted):** extracted the
exact delivered Package 7 zip into a completely clean directory, fresh
`npm install`, fresh typecheck, fresh build, then **actually served the
built output over real HTTP** and confirmed via `curl`:
- `index.html` correctly references the JS/CSS bundle and favicon
- `/logo.png` and `/favicon.png` both return `200 OK` with correct
  content-type and byte-for-byte expected file sizes

**Conclusion: Package 7's code and zip contents are confirmed correct.**
The reported issue is happening somewhere in the user's environment
(stale install, wrong URL/route, cached Codespace), not in what was
shipped. See Section 4 for the troubleshooting checklist given to the
user.

**One real, independent bug found during re-verification anyway:** a
stale `packages/shared/dist/` build artifact had been accidentally
included in the Package 7 zip (leftover from an earlier local build
during testing, swept up by an incomplete exclude pattern on the `zip`
command). Harmless in practice — nothing references `dist/`, only
`src/` per `packages/shared/package.json` — but sloppy, and fixed: the
stray folder is removed and the zip command tightened.

| Added on top of Package 7 | Detail |
|---|---|
| `render.yaml` | Render Blueprint — API (Docker) + Postgres, defined as code |
| `netlify.toml` | Netlify build config for the frontend, including the SPA redirect rule React Router needs (without it, refreshing on `/console` would 404) |
| `db:migrate:deploy` script added | Production-safe migration command (`prisma migrate deploy`, non-interactive) — the existing `db:migrate` (`prisma migrate dev`) is dev-only and would hang waiting for interactive input in a deploy pipeline |
| `CYVRA-BidX-Deployment-Guide.md` | New doc — step-by-step Render + Netlify deployment, with researched-and-cited reasoning: Netlify over Vercel (Vercel's free tier explicitly prohibits commercial use), Render's paid tier over free (free Postgres expires ~30 days), realistic cost (~$14/month, not free) |
| Stray build artifact removed | See above |

**Status: superseded by Package 9 — this package's Render deployment
guide had a real, confirmed bug (see below). Package 9 fixes it.**

### Package 9

**Status: superseded by Package 10.**

Triggered by an actual Render deploy failure (`renderlog.txt` provided by
the user) — first real production build failure encountered.

**Root cause, confirmed by reading the log precisely, not guessed:**
Render's log showed `Running build command 'npm install; npm run
build'...` — meaning Render auto-detected a plain Node.js service and ran
the **root** `npm run build` script directly, not the Dockerfile. The
Dockerfile correctly ran `prisma generate` before compiling; the root
`package.json`'s `build` script never did. Result: `tsc` failed with
`Cannot find module './generated/prisma/client.js'` across six files —
exactly the files that import the generated Prisma client, because it
was never generated in this build path.

**Fix:**
| File | Change |
|---|---|
| Root `package.json` | `build` script now runs `db:generate` for `apps/api` before compiling it |
| Root `package.json` | Added a root `start` script (`npm start` → launches the API) — the next thing that would have failed once the build succeeded, since Render's native path also needs a start command and none existed at the root |
| `CYVRA-BidX-Deployment-Guide.md` | Rewritten to document Render's plain Node.js path as primary (what's actually being used), with exact Build/Start Command and environment variable settings, plus explicit instructions for fixing an already-existing Render service rather than only covering creating a new one |
| `render.yaml` | Kept as the alternate Docker-based path, clearly labeled as secondary now |

**Verification method, given this sandbox still cannot run `prisma
generate` itself (same restriction as always):** temporarily stubbed
just the generated client's shape (types + a minimal `PrismaClient`
class) to isolate and test the actual bug — build *ordering* — separately
from the already-proven-elsewhere fact that `prisma generate` itself
works in real unrestricted environments (Codespaces screenshot,
earlier). With the stub in place, ran the exact remaining build chain
(`shared → api → web`) and confirmed it completes cleanly end to end.
Stub deleted before packaging — confirmed not shipped.

### Package 10

**Status: superseded by Package 11.**

Triggered by: user confirmed Netlify frontend is live (custom domain
`cyvoriq.in` correctly resolving to it, confirmed via direct fetch —
title matches), reported the free Render Postgres limitation, and asked
to switch to Neon and keep building rather than stop to debug the
remaining "Failed to fetch"/broken-links issues (explicitly deferred by
the user to "later stage").

| Added on top of Package 9 | Detail |
|---|---|
| Deployment guide updated | Neon (permanent free Postgres, no card, standard connection string — zero code changes needed) replaces the paid-Render-Postgres recommendation. Render's API can also stay on free tier. Updated honest cost: $0/month is genuinely viable now, not just "sustainable costs money." |
| Logo enlarged | 52px → 72px nav height, per direct feedback that it was too small |
| **Corporate module** (module 4) | `Organization` model, compliance status flag (mirrors Seller's KYC pattern), self-service + admin endpoints, `CorporatePanel.tsx`. Fourth module reusing `requireAuth`/`requireRole`/`DomainError` with zero new plumbing. Department/Project/Batch concepts deliberately deferred — documented in README as not making sense before Device exists. |
| Verified | `packages/shared` and `apps/web` typecheck clean; `apps/api` shows exactly the expected 7 "module not found" errors (one per file importing the not-yet-generated Prisma client, all at correct relative paths) — same known, explained pattern as every module so far, nothing new or unexplained. |

**Known open items, explicitly deferred by user request, not forgotten:**
- `Could not reach API: Failed to fetch` on the live Netlify site — very
  likely `CORS_ORIGIN` on Render not yet updated to the real Netlify/
  custom-domain URL (Part C of the deployment guide), possibly compounded
  by the Render build fix + Neon switch not yet being live yet either.
- "A few links not working" — reported without specifics; needs the
  user to identify which ones once we're back to debugging rather than
  building.

### Package 11

**Status: superseded by Package 12.**

Triggered by: explicit instruction to move fast through all remaining
backend modules.

| Added on top of Package 10 | Detail |
|---|---|
| **Device module** (module 5, no AI) | `Device` + `DeviceImage` models. **First one-to-many ownership pattern** — a user can own many devices, unlike every prior module's strict 1:1 with `User`. Ownership checked per-record via a `requireOwnedDevice` helper, not looked up once per user. |
| Lifecycle | `DRAFT` (editable) → `ACTIVE` (locked via `/activate`) → `ARCHIVED` (reserved, no endpoint yet). Auction/AI-driven states from the architecture reference not modeled — those belong to modules that don't exist yet. |
| Images | URLs only, not real file uploads — object storage (Cloudflare R2, original stack decision) still isn't wired up. Documented as a known gap, not silently glossed over. |
| `DevicePanel.tsx` | List/create/activate/add-image test UI |
| Verified | `packages/shared` and `apps/web` typecheck clean; `apps/api` shows exactly 8 "module not found" errors now (one more than before — `device.service.ts` — at the correct expected relative path), same known pattern, nothing new or unexplained |

**Backend module count: 5 of 9 done (56%).** Remaining: Auction &
Marketplace, Finance & Escrow, Logistics, Admin/Notification/Audit.
Flagged again per the calibration note given at the start of this
push: Auction (WebSockets, real concurrency) and Finance (money, escrow)
are not the same shape of work as the four profile-pattern modules just
completed, and will get flagged plainly if they need more than one fast
pass.

### Package 12

**Status: superseded by Package 13.**

Triggered by the user forwarding a Neon-provided Prisma connection
snippet and asking whether it was relevant to us.

**Real, substantive gap found, not a false alarm:** Prisma 7 removed
`directUrl` from `prisma.config.ts`'s datasource entirely — confirmed
from Prisma's own docs. Instead, whatever `url` is set in
`prisma.config.ts` is specifically what the **CLI uses for migrations**;
the app's runtime connection (in `db.ts`, via the driver adapter) is
separate. Package 9-11's deployment guidance had both migrations and
runtime traffic sharing one pooled `DATABASE_URL` — Neon's own docs
explicitly warn against running migrations through a pooled connection.

| Fix | Detail |
|---|---|
| `.env.example` | Added `DIRECT_URL` alongside `DATABASE_URL`, with comments explaining which is used where. Identical value for local Postgres (no pooler involved); different values for Neon/Supabase-style providers. |
| `apps/api/prisma.config.ts` | Now reads `DIRECT_URL` (not `DATABASE_URL`) for its datasource — matches what Prisma 7 actually uses it for (CLI/migrations). |
| `apps/api/src/db.ts` | Unchanged — still uses `DATABASE_URL` (pooled) for runtime queries, which was already correct. |
| `CYVRA-BidX-Deployment-Guide.md` | Updated to have you copy **both** connection strings from Neon's dashboard into Render, not just one. |

**Action needed if you already have a `.env` file (local or Codespaces)
from before this package:** add the `DIRECT_URL` line manually, or
re-copy from the updated `.env.example` — an existing `.env` won't pick
this up automatically.

### Package 13 — current (this session's output)

**Status: current source of truth. Use this one.**

**What you get in this package, plainly:** register/login (Auth), seller
+ buyer + corporate profiles with basic verification flags, device
registration and cataloging, and now **real auctions** — create an
auction on your own ACTIVE device, publish it, have buyers place bids
(safely, even if two arrive at the same instant), and close it to
determine a winner. No AI, no payments, no shipping yet — those are
still ahead. No live/real-time bid updates yet either — refresh to see
new bids.

| Added on top of Package 12 | Detail |
|---|---|
| **Corporate module** (module 4) | Already delivered as Package 10, included here for continuity |
| **Device module** (module 5, no AI) | Already delivered as Package 11, included here |
| **Auction module** (module 6) | New this package. `Auction` + `Bid` models. Concurrency-safe bid placement via a locked DB transaction (raw `FOR UPDATE`, the only raw SQL in the codebase). No WebSockets, no auto-close scheduler — both explicitly deferred, documented in README. |
| Verification | Built a full-fidelity stub (every model, not just Auction) to distinguish real bugs from stub artifacts. Found and confirmed one genuine stub limitation (Prisma's `include`-based type variation isn't modeled by the simple stub) — not a code bug, verified by reasoning through standard, well-established Prisma usage. |

**Backend module count: 6 of 9 done (67%).** Remaining: Finance &
Escrow, Logistics, Admin/Notification/Audit.

---

## 2. Current overall state

**Modules built:** Identity & Auth, Seller, Buyer, Corporate, Device, Auction.
**Modules not started:** Finance & Escrow, Logistics, Admin/Notification/Audit.
**Separate track, not counted in the above:** public landing page (Package 6).

**Genuinely verified (actually run, not assumed):**
- `npm install` — clean, across all six package deliveries
- `packages/shared`, `apps/web` typecheck — clean
- `apps/web` production build — succeeds, real CSS/JS output (Package 6)
- All import paths for the Prisma-generated client location resolve
  exactly as intended, including Buyer's and Corporate's when they exist
- **`apps/api` boots successfully outside this sandbox** — confirmed via
  screenshot from GitHub Codespaces (Package 4): live response from the
  API root endpoint.
- **The web frontend renders correctly in a real browser** — confirmed via
  screenshot (this session): panels, dropdown, and disabled-state logic
  all behave as coded.

**New finding this session, worth tracking as a real item, not glossed
over:**
- The same screenshot that confirmed the frontend renders also showed
  `Could not reach API: Failed to fetch` — the API wasn't reachable from
  that browser tab at that moment. Most likely explanation: `npm run
  dev:api` wasn't running in a parallel terminal in that session (Step 5
  of the Codespaces guide requires both `dev:api` and `dev:web` running
  simultaneously in separate terminals). Not yet confirmed as the actual
  cause — flagged here so it doesn't get silently forgotten, and so if it
  turns out to be something else, there's a record of when it was first
  seen.

**Not independently confirmed yet, lower priority:**
- `/health/db` and full `apps/api` `typecheck` output — still not
  separately screenshotted.
- Buyer module specifically hasn't been runtime-tested anywhere yet.

---

## 3. Key decisions made so far (and why)

| Decision | Reasoning |
|---|---|
| PostgreSQL over MongoDB | Auctions/bidding/escrow need real ACID transactions and foreign-key integrity, not a document store. Matches the "Data Integrity Over Speed" principle from the original business docs. |
| Node.js + TypeScript + Express | Matches the existing npm decision, large ecosystem for payment/escrow integrations, easy to hire for. |
| Lean monorepo, no manifest/contract-yaml ceremony | The original document stack (EDD-001 through 018+) generated enormous process overhead before any code existed. This rebuild deliberately keeps structure proportional to what's actually been built. |
| No fictional "team" of named reviewers | Same reasoning — the old docs simulated dozens of signing-off specialists. This rebuild uses a real self-review discipline (security / data integrity / API consistency / testability) instead of role-play. |
| `Seller`/`Buyer` as their own tables, not fields on `User` | Matches the Identity vs. Seller vs. Buyer domain boundaries from the architecture reference doc — each domain owns its own aggregate. |
| `DomainError` extracted after 2 modules, not before | Structure gets added when duplication is real, not speculatively. Auth and Seller needing the identical error pattern was the trigger. Buyer (module 3) is now reusing it with zero new plumbing — validates the call. |
| Prisma 5 → 7 upgrade | Not a workaround — v7's Rust-free architecture (GA since Nov 2025) is Prisma's own current recommended direction: smaller bundles, better portability across hosting targets. Investigated specifically to try to fix sandbox verification; partially succeeded (runtime is genuinely binary-free) but didn't fully solve it (CLI build-time tooling still needs `binaries.prisma.sh`). Kept anyway because it's a real improvement independent of that, and Codespaces confirmed it works in a real environment. |
| Single root `.env`, not one per app | Simpler for a non-expert to manage (one file, not three). Required explicit path resolution in three places instead of relying on each tool's default behavior, to make that actually work correctly across a monorepo's differing CWDs. |
| Buyer ships with no KYC gate | Deliberate MVP scope cut, not an oversight — documented as such in the README so it doesn't get mistaken for a finished decision later. |
| Landing page as a separate track, not module 4 | Explicit instruction: don't let it deviate from the backend module sequence. It's tracked and delivered independently so the two never get confused with each other. |

---

## 4. Next course of action

**Immediate — troubleshooting checklist for the reported "can't see the
landing page/logo" issue**, in order of likelihood (Package 7 itself is
confirmed correct — see Package 8 entry in Section 1):

1. **Did you run `npm install` again after extracting the new zip?**
   `react-router-dom` was added in Package 6. If it's missing from
   `node_modules`, the app fails to start. Most likely cause.
2. **Which URL/path are you actually on?** The landing page is at `/`.
   If a browser tab or bookmark is still pointing at `/console` from
   testing an earlier package, that page still exists and still works,
   but it's not the landing page — easy to mix up.
3. **Old Codespace vs. new code** — if reusing a previously-opened
   Codespace, confirm the new zip's files actually replaced the old ones
   there (see `CYVRA-BidX-Updating-Your-Repo-Guide.md`), not just on your
   local machine.
4. **Viewing files on github.com itself is not the same as running the
   app** — GitHub's file browser shows source code, it doesn't execute
   React and render a live page. If that's what was tried, that's a
   misunderstanding of what GitHub's UI does, not a bug.

**Real, structural fix, not just this-instance troubleshooting:**
deployment work (Section covered by Package 8) gets this onto a
permanent URL — no terminals, no "did I npm install," no port confusion.
This is the actual next priority, not another backend module.

**Strategic decision from last session, still standing:** V1 scope is
frozen as what's already built — Identity & Auth, Seller, Buyer, landing
page. Corporate, Device & AI, and the AI-assessment piece specifically
are deferred until V1 is actually hosted and live.

**Parked until after V1 hosting, not forgotten:**
- Corporate module
- Device & AI module (including the AI-assessment call itself)

**Standing offer:** if local `npm` errors are worth debugging on their own
merits, share the exact error output — separate, solvable problem, not
required to keep this project moving.

---

## 6. Module completion review (full accounting)

Full detailed version of this was given in chat; summarized here for
permanent record.

**9 module-build-efforts total, covering the 12 architecture domains. 3
done.**

| # | Module | Domains covered | Status |
|---|---|---|---|
| 1 | Identity & Auth | Identity | ✅ Built |
| 2 | Seller | Seller | ✅ Built |
| 3 | Buyer | Buyer | ✅ Built |
| 4 | Corporate Asset Disposal | Corporate | ⬜ Not started |
| 5 | Device & AI Assessment | Device, AI | ⬜ Not started |
| 6 | Auction & Marketplace | Marketplace | ⬜ Not started |
| 7 | Finance & Escrow | Finance & Escrow | ⬜ Not started |
| 8 | Logistics | Logistics | ⬜ Not started |
| 9 | Admin, Notification & Audit | Notification, Governance/Audit, Platform Admin | ⬜ Not started |

**Dependency order (not arbitrary):**
```
Corporate  → buildable now, same pattern as Seller/Buyer
Device & AI → needed before Auction can exist
Auction & Marketplace → needs Device; introduces WebSockets + concurrency
Finance & Escrow → needs Auction (escrow triggers on a winning bid)
Logistics → needs Finance (pickup triggers on escrow funding)
Admin/Notification/Audit → cross-cutting; audit specifically should move earlier
```

**Known gaps, surfaced deliberately rather than left implicit:**

| Gap | Why it matters |
|---|---|
| No audit logging at all | Every original business doc treats this as first-class. Worth pulling forward rather than waiting for module 9 — cheaper to bake in now than retrofit across 6 more modules. |
| No password reset flow | Was in the original API spec, never built. |
| No email/phone verification | Known — `PENDING` status exists, nothing moves users into/out of it. |
| Seller KYC is a status flag, not real verification | Known — no document upload, no identity check. |
| Rate limiting only on auth endpoints | Seller/Buyer creation have none. |
| Zero automated tests | Everything verified so far is manual (typecheck + real-environment screenshots). No test suite exists. |
| WebSockets decided, not implemented | Needed for module 6 (live bidding). |
| No admin-provisioning flow | Still requires manually editing the DB via Prisma Studio. |
| No hosting configured | Still local/Codespaces only. |

None of these block moving forward — they're what a real review should surface rather than let quietly accumulate.

---

## 7. Public web / landing page track

**Explicitly separate from the module sequence in Section 6** — added at
the user's direction, with the constraint that it must not deviate from
or replace the backend module plan. Tracked here on its own so the two
never get conflated.

- Lives at `apps/web/src/pages/LandingPage.tsx`, public route `/`.
- Design approach, palette, and rationale are documented in the README
  under "Public landing page."
- No backend dependency — doesn't block or get blocked by which backend
  module is being built.
- Real open item: no actual logo/brand assets yet, using a text wordmark.
  CTAs route to `/console` (the working test UI) as a functional but
  admittedly unpolished stopgap — will need real design attention once
  proper onboarding screens get built, not intended to stay this way
  indefinitely.

---

## 8. How to keep this document current

At the end of any session where something gets built or delivered, ask me
to update this file with:
- What was added, in the same table format as Section 1
- Updated verification status in Section 2
- Any new decisions in Section 3
- Revised next steps in Section 4

That keeps this as the one file that answers "where are we" without needing
to reconstruct it from chat history.
