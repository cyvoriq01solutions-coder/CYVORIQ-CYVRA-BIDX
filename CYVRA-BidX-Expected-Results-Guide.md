# What "Working" Actually Looks Like — Expected Results Guide

This document is different from the other two guides. `CYVRA-BidX-GitHub-Setup-Guide.md`
and `CYVRA-BidX-Codespaces-Guide.md` tell you *what to run*. This one tells
you *what you should see* when it works — so you're comparing your actual
screen against a known-good example, not guessing whether silence or a
wall of text means success.

**How to use this:** run through `CYVRA-BidX-Codespaces-Guide.md` as
normal, and check each step here as you go. Anything from my own source
code (JSON shapes, exact server messages) is shown exactly — I wrote that
code, so I know precisely what it produces. Anything from a third-party
tool's own output (npm, Prisma CLI, Vite banners) is described as "the
general pattern to expect," flagged as such, since I can't run those tools
myself in my environment to capture their literal wording.

---

## Part 1 — Setup steps

### `npm install`

**✅ Looks like:**
```
added 336 packages, and audited 340 packages in 45s

XX packages are looking for funding
  run `npm fund` for details

2 vulnerabilities (1 moderate, 1 high)
```

**This is normal — don't panic at the vulnerabilities line.** That's npm
telling you some dependency-of-a-dependency has a known issue, not that
anything is broken. Every real-world Node project has some of these. Not
something to fix right now.

**❌ Looks like:** red text containing the word `error`, or the command
exiting without the "added X packages" summary line at all. That's a real
problem — copy the red text and send it back.

---

### `docker compose up -d postgres`

**✅ Looks like:**
```
[+] Running 2/2
 ✔ Network cyvra-bidx_default   Created
 ✔ Container cyvra-postgres     Started
```

Give it about 10 seconds after this before moving on — the container
reports "Started" before Postgres inside it is fully ready to accept
connections.

**❌ Looks like:** anything mentioning `port is already allocated` (something
else on your machine/Codespace is already using port 5432) or repeated
`unhealthy` status.

---

### `npm run db:generate --workspace=apps/api`

**✅ General pattern to expect** (exact wording may vary slightly by
Prisma version):
```
✔ Generated Prisma Client (v7.9.x) to ./src/generated/prisma in XXXms
```

**This is the single most important line in this whole document.** This
exact command is the one that's been impossible to verify until you ran
it in Codespaces. A checkmark and "Generated Prisma Client" here means
the thing we've been stuck on for several rounds is genuinely resolved.

**❌ Looks like:** red text mentioning `binaries.prisma.sh`, `403
Forbidden`, or `schema-engine`. If you see this in Codespaces (unlike in
my own environment), that would actually be a surprising, worth-reporting
result — Codespaces should have normal internet access.

---

### `npm run typecheck --workspace=apps/api`

**✅ Looks like:**
```
> @cyvra/api@0.1.0 typecheck
> tsc --noEmit

```
**That's it. Nothing else.** This is the one place where "nothing
happened" is exactly what you want to see — TypeScript's checker only
prints something when it finds a problem. A silent return to your command
prompt is a clean pass, not a stuck or broken command.

**❌ Looks like:** lines in the form `src/modules/.../file.ts(12,5): error TS2345: ...`
— a filename, a line number, and a description. Any of these means a real
type error; copy the whole block.

---

### `npm run db:migrate --workspace=apps/api`

**✅ Looks like:** a prompt asking you to name the migration —

```
? Enter a name for the new migration: › 
```

Type something like `init` and press Enter. Then:

```
Applying migration `20260801120000_init`

Your database is now in sync with your schema.
```

This is the step that actually creates the `users`, `sellers`, `buyers`,
and `refresh_tokens` tables inside Postgres.

---

### `npm run dev:api`

**✅ Looks like, and then stops updating (this is correct):**
```
CYVRA API listening on http://localhost:4000
```

This line comes directly from my code (`apps/api/src/index.ts`) — it's
exact, not a paraphrase. The terminal will look "stuck" after this — that's
correct, it means the server is running and waiting for requests. Leave
this terminal open and use a second one for the next steps.

---

### Visiting `/health` in the browser

**✅ Looks like exactly this** (this is the response envelope from my own
`health.ts`, not a general Express example):
```json
{
  "status": "ok",
  "service": "cyvra-api",
  "timestamp": "2026-08-01T12:34:56.789Z"
}
```

### Visiting `/health/db`

**✅ Looks like:**
```json
{
  "status": "ok",
  "database": "connected"
}
```

**❌ If the API is up but this specifically fails:**
```json
{
  "status": "error",
  "database": "unreachable",
  "message": "..."
}
```
That would mean the API process is fine but it can't reach Postgres —
check that `docker compose up -d postgres` is still running.

---

### `npm run dev:web`

**✅ General pattern to expect:**
```
  VITE v5.4.x  ready in 400 ms

  ➜  Local:   http://localhost:5173/
```

Codespaces will also pop up a notification offering to open this port in
your browser — click it.

---

## Part 2 — What the running app should actually look like

Open the forwarded port 5173 page. You should see, top to bottom:

1. **"CYVRA BidX"** heading, with **"API ✅ ok (cyvra-api)"** and
   **"Database ✅ connected"** — both green checkmarks. If either shows a
   red ❌ instead, something in Part 1 didn't complete.
2. **"Identity & Auth module — manual test panel"** — an email field,
   password field, a role dropdown (BUYER/SELLER/CORPORATE), and Register /
   Login / Call /me buttons.
3. **"Seller module — manual test panel"** — greyed out until you're
   logged in.
4. **"Buyer module — manual test panel"** — same, greyed out until logged in.

---

## Part 3 — Testing the actual features (the real proof)

Booting is good evidence, but this is the part that proves the business
logic itself works, not just that the server starts.

### Test A — Register as a Seller

1. Enter any email (e.g. `seller@test.com`), a password 8+ characters,
   select role **SELLER**, click **Register**.
2. **✅ Expect:** the message changes to `Registered as SELLER. Tokens
   issued.` and a line appears below reading `Signed in as seller@test.com...`

### Test B — Confirm the token actually works

1. Click **Call /me**.
2. **✅ Expect:** `/me returned: seller@test.com (SELLER, ACTIVE)`

This one line proves the entire Identity & Auth chain: your password was
hashed and stored, a JWT was issued, and that JWT was verified on a
follow-up request. This is the real equivalent of the `typecheck` pass,
but for runtime behavior instead of types.

### Test C — Create a Seller profile

1. In the Seller panel, type a display name (e.g. `My Test Shop`), click
   **Create profile**.
2. **✅ Expect:** message `Seller profile created.` and a JSON block
   appears looking like:
   ```json
   {
     "id": "3f2a1b9c-...",
     "userId": "a1b2c3d4-...",
     "displayName": "My Test Shop",
     "businessName": null,
     "addressLine": null,
     "city": null,
     "state": null,
     "postalCode": null,
     "country": null,
     "kycStatus": "NOT_SUBMITTED"
   }
   ```
   The exact `id`/`userId` values will be different random UUIDs — that's
   expected. What matters is the shape and `"kycStatus": "NOT_SUBMITTED"`.

### Test D — Submit KYC

1. Click **Submit KYC**.
2. **✅ Expect:** message `KYC status is now PENDING.` and the JSON block
   updates to show `"kycStatus": "PENDING"`.

### Test E — Register as a Buyer and create a profile

1. In the Auth panel, change the email to something new (e.g.
   `buyer@test.com`), change the role dropdown to **BUYER**, click
   **Register** again (this logs you in as the new user).
2. In the Buyer panel, type a display name, click **Create profile**.
3. **✅ Expect:** message `Buyer profile created.` and a JSON block with
   your buyer profile — no `kycStatus` field at all (Buyer doesn't have
   one, by design).

---

## Part 4 — Definition of Ready (the actual scorecard)

If every box below is checked, that's a genuine, tested "yes" — not an
assumption — and we move to the next module with real confidence.

- [ ] `npm install` completed with no red error text
- [ ] `docker compose up -d postgres` shows the container Started
- [ ] `npm run db:generate` shows a success checkmark, no red `Error:`
- [ ] `npm run typecheck --workspace=apps/api` produced no output (silence = pass)
- [ ] `npm run db:migrate` completed and created a migration
- [ ] `npm run dev:api` shows `CYVRA API listening on http://localhost:4000` and stays running
- [ ] `/health` returns the JSON shown above
- [ ] `/health/db` shows `"database": "connected"`
- [ ] `npm run dev:web` starts and the page loads with both health checks green
- [ ] Register as SELLER → message confirms tokens issued
- [ ] Call `/me` → returns your email, role, and status correctly
- [ ] Create Seller profile → JSON shows `kycStatus: "NOT_SUBMITTED"`
- [ ] Submit KYC → `kycStatus` changes to `"PENDING"`
- [ ] Register as BUYER → Create Buyer profile → JSON returned, no KYC field

**All checked → this package is confirmed working end to end, not just
booting. Genuinely ready for the next module.**

**Some unchecked → that's useful, specific information, not a setback.**
Tell me exactly which box, and what you saw instead of what's described
here — that's a precise bug report, not a vague "it doesn't work."
