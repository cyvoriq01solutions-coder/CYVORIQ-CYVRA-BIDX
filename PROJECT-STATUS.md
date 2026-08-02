# CYVRA BidX — Project Status & Delivery Log

**Purpose of this document:** a single place that always answers "what have we
actually built, what's in each download, and what's next." Update this file
(or ask me to) at the end of every work session, rather than reconstructing
the history from chat scrollback.

**Last updated:** Buyer module build (module 3) — Package 4's `apps/api` confirmed working in Codespaces.

**Verification milestone reached:** the user ran Package 4 in GitHub Codespaces and got a live response from the API root endpoint (`{"message": "CYVRA BidX API", "version": "0.1.0"}`), confirmed via screenshot. This is strong indirect proof that `prisma generate` succeeded and the full Auth + Seller module chain compiled and booted correctly — `db.ts` imports the generated client at module load time, so the process could not have started otherwise. `/health/db` (direct Postgres connectivity) and the full `typecheck` output weren't separately confirmed, but the app booting at all is a high-confidence signal on its own. Package 4 is frozen on this basis.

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

| Added on top of Package 4 | Detail |
|---|---|
| Prisma schema | `Buyer` model (own table, references `User` via `userId`, one-to-one) |
| `apps/api/src/modules/buyer/` | Create profile, get/update own profile, admin lookup by id |
| Deliberately no KYC state machine | Unlike Seller, a `BUYER`-role user can create a profile and participate immediately — no approval gate. MVP simplification, documented as such in the README, not presented as a finished decision. |
| Web | `BuyerPanel.tsx` — same self-service pattern as `SellerPanel.tsx` |
| Shared types | `BuyerProfile` |
| Third consecutive module reusing `requireAuth`/`requireRole`/`DomainError` unchanged | The payoff of extracting those in the Seller module rather than per-module: zero new plumbing needed here. |

---

## 2. Current overall state

**Modules built:** Identity & Auth, Seller, Buyer.
**Modules not started:** Corporate, Device & AI, Auction & Marketplace,
Finance & Escrow, Logistics, Admin/Notification.

**Genuinely verified (actually run, not assumed):**
- `npm install` — clean, across all five package deliveries
- `packages/shared` typecheck — clean
- `apps/web` typecheck — clean
- All import paths for the Prisma-generated client location resolve
  exactly as intended, including Buyer's (TypeScript confirms "module not
  found" at precisely the expected paths, not a path-syntax error)
- **`apps/api` boots successfully outside this sandbox** — confirmed via
  screenshot from GitHub Codespaces (Package 4): live response from the
  API root endpoint. Since the app imports the Prisma-generated client at
  module load time, this is strong indirect proof `prisma generate`,
  install, and boot all work correctly in a normal (non-sandboxed)
  environment.

**Not independently confirmed yet, lower priority now given the above:**
- `/health/db` (direct Postgres connectivity) wasn't separately
  screenshotted, nor was full `typecheck` output for `apps/api`. Given the
  app booted at all, these are treated as likely-fine rather than blocking
  — but worth a quick look next time you're in the Codespace if convenient,
  not worth stalling on.
- The Buyer module specifically hasn't been run anywhere yet (built this
  session, after the Codespaces confirmation) — same sandbox limitation
  applies to verifying it here as applied to Auth and Seller before their
  own confirmation.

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

---

## 4. Next course of action

**Immediate:** none blocking — Package 4 is confirmed working outside the
sandbox, so Buyer (Package 5) was built on top of that confidence rather
than waiting for a second round of proof.

**Optional, low-priority:** if you're back in the Codespace anyway, running
`npm run typecheck --workspace=apps/api` and hitting `/health/db` would
close the two small gaps noted in Section 2 — not required, just tidy.

**Next module:** Corporate or Device & AI — Corporate is structurally
similar to Seller/Buyer (profile + role check, though with bulk-project
concepts on top); Device & AI is a bigger jump (introduces the AI
assessment domain and file/image handling for the first time). Flag which
one matters more to test next, or default to Corporate for continuity
with the pattern already established.

**Standing offer:** if local `npm` errors are worth debugging on their own
merits (useful for general development, not just this project), share the
exact error output — separate, solvable problem, not required to keep
this project moving.

---

## 5. How to keep this document current

At the end of any session where something gets built or delivered, ask me
to update this file with:
- What was added, in the same table format as Section 1
- Updated verification status in Section 2
- Any new decisions in Section 3
- Revised next steps in Section 4

That keeps this as the one file that answers "where are we" without needing
to reconstruct it from chat history.
