# CYVRA BidX — Project Status & Delivery Log

**Purpose of this document:** a single place that always answers "what have we
actually built, what's in each download, and what's next." Update this file
(or ask me to) at the end of every work session, rather than reconstructing
the history from chat scrollback.

**Last updated:** Prisma 7 migration + env-loading bug fix (Package 4).

---

## 1. Delivery log — what's in each package

You've received three packages so far. **Each one supersedes the last** —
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

### Package 3 — current (this session's output, delivered alongside this document)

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

### Package 4 — current (this session's output)

**Status: current source of truth. Use this one.**

Everything in Package 3, **plus** a real architecture investigation
triggered by your report that local `npm` wasn't working either.

| Change | Detail |
|---|---|
| Prisma upgraded 5.x → 7.9.0 | Prisma went Rust-free by default in v7 (GA since Nov 2025). Investigated specifically to see if it would remove the `binaries.prisma.sh` dependency that's blocked verification since Package 2. |
| Result of that investigation | **Partial fix, confirmed empirically, not assumed.** The runtime query engine is genuinely Rust-free now (WASM + `@prisma/adapter-pg`). But `prisma generate`/`migrate` still need a separate "schema-engine" binary at build time, and that's *still* only available from `binaries.prisma.sh` — no npm-hosted alternative exists. This sandbox structurally cannot verify `apps/api`, under any Prisma configuration. That's now proven, not just repeated. |
| Real bug found and fixed, unrelated to Prisma | npm workspace scripts run with CWD set to the workspace folder (`apps/api`), not the repo root — confirmed by direct test. The original `dotenv/config` calls (API and, separately, Vite for the web app) would have silently loaded the wrong `.env` location, even with everything else correct. Fixed in `src/index.ts`, `prisma.config.ts`, and `vite.config.ts` by explicitly resolving the repo-root `.env` regardless of invocation context. |
| New required file | `apps/api/prisma.config.ts` — Prisma 7 moved the database connection URL here from `schema.prisma`; the old `url = env(...)` in the datasource block is deprecated in v7. |
| `CYVRA-BidX-Codespaces-Guide.md` | New standalone doc — a no-local-setup path using GitHub Codespaces (free tier, 120 core-hours/month), specifically because local `npm` has been unreliable. This is the recommended next step for actually closing the verification loop. |

---

## 2. Current overall state

**Modules built:** Identity & Auth, Seller.
**Modules not started:** Buyer, Corporate, Device & AI, Auction & Marketplace,
Finance & Escrow, Logistics, Admin/Notification.

**Genuinely verified (actually run, not assumed):**
- `npm install` — clean, across all four package deliveries
- `packages/shared` typecheck — clean
- `apps/web` typecheck — clean
- All five relative import paths for the new Prisma-generated client
  location resolve exactly as intended (TypeScript confirms "module not
  found" at precisely the expected paths — the paths themselves are right,
  just the module doesn't exist yet because generation can't run here)

**Not yet verified, now for a well-understood, structural reason rather
than an unexplained gap:**
- `apps/api` typecheck, and the Prisma-generated client it depends on.
  Confirmed through direct investigation (not assumption) that this
  sandbox cannot reach `binaries.prisma.sh` under any Prisma
  configuration, including the new Rust-free v7 architecture — the CLI's
  schema-engine binary has no alternative source. This is not something
  further effort inside this sandbox can fix.
- **This is why `CYVRA-BidX-Codespaces-Guide.md` exists.** It's the
  actual next action, not another round of "please check locally."

---

## 3. Key decisions made so far (and why)

| Decision | Reasoning |
|---|---|
| PostgreSQL over MongoDB | Auctions/bidding/escrow need real ACID transactions and foreign-key integrity, not a document store. Matches the "Data Integrity Over Speed" principle from the original business docs. |
| Node.js + TypeScript + Express | Matches the existing npm decision, large ecosystem for payment/escrow integrations, easy to hire for. |
| Lean monorepo, no manifest/contract-yaml ceremony | The original document stack (EDD-001 through 018+) generated enormous process overhead before any code existed. This rebuild deliberately keeps structure proportional to what's actually been built. |
| No fictional "team" of named reviewers | Same reasoning — the old docs simulated dozens of signing-off specialists. This rebuild uses a real self-review discipline (security / data integrity / API consistency / testability) instead of role-play. |
| `Seller` as its own table, not fields on `User` | Matches the Identity vs. Seller domain boundary from the architecture reference doc — each domain owns its own aggregate. |
| `DomainError` extracted after 2 modules, not before | Structure gets added when duplication is real, not speculatively. Auth and Seller needing the identical error pattern was the trigger. |
| Prisma 5 → 7 upgrade | Not a workaround — v7's Rust-free architecture (GA since Nov 2025) is Prisma's own current recommended direction: smaller bundles, better portability across hosting targets. Investigated specifically to try to fix sandbox verification; partially succeeded (runtime is genuinely binary-free) but didn't fully solve it (CLI build-time tooling still needs `binaries.prisma.sh`). Kept anyway because it's a real improvement independent of that. |
| Single root `.env`, not one per app | Simpler for a non-expert to manage (one file, not three). Required explicit path resolution in three places instead of relying on each tool's default behavior, to make that actually work correctly across a monorepo's differing CWDs. |

---

## 4. Next course of action

**Immediate:**
1. Follow `CYVRA-BidX-Codespaces-Guide.md` — free, no local setup, works
   around your local `npm` issues entirely rather than debugging them.
2. Report back what Step 5 in that guide shows: either a clean pass
   (real confirmation, we move on) or a real error message (something
   worth fixing before the next module).

**Once that's closed out, next module is Buyer** (simpler than Seller — no
KYC state machine, just profile + role check) unless you'd rather sequence
differently.

**If your local `npm` errors turn out to be worth fixing anyway**
(independent of this project — a working local Node setup is useful
generally), share the exact error output and that's a separate, solvable
problem. Not required to keep moving, though — Codespaces sidesteps it
entirely for now.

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
