# Running & Verifying CYVRA BidX With No Local Setup (GitHub Codespaces)

This is for when your local machine's `npm` is being unreliable and you'd
rather verify the project in a clean, cloud-based environment instead of
debugging your local setup. Codespaces gives you a full computer in the
cloud — Node.js, git, a terminal, and (crucially) **unrestricted internet
access** — running in your browser. Nothing to install.

**Cost:** free for personal GitHub accounts. You get 120 core-hours/month
(about 60 real hours on the standard machine), and the free tier doesn't
require a credit card. Just don't leave a Codespace running idle for days
— stop it when you're done (Step 6 covers this).

---

## Prerequisite: the code needs to be on GitHub first

Codespaces launches from a GitHub repository, so the project needs to be
pushed there before you can open a Codespace. If you haven't done this
yet, there are two ways — pick whichever is easier for you:

### Option 1 — You have git working, just not npm

Follow `CYVRA-BidX-GitHub-Setup-Guide.md` (delivered earlier) up through
Step 6 (the push). None of those steps need `npm` — they're pure git
commands. Once pushed, come back here.

### Option 2 — Nothing local is cooperating

Skip git entirely and use GitHub's website:

1. Create the empty repository as described in `CYVRA-BidX-GitHub-Setup-Guide.md`,
   **Step 3** (same instructions — create it empty, no auto-generated files).
2. On the new repo's page, click **"uploading an existing file"** (a link
   shown on the empty repo page).
3. Unzip the delivered project zip on your computer first (most operating
   systems: right-click → Extract All / Extract Here).
4. Drag the **contents** of the unzipped folder — not the folder itself —
   onto the GitHub upload page. Modern GitHub preserves folder structure
   when you drag a whole tree in.
5. Scroll down, add a commit message like `Initial upload`, click
   **Commit changes**.

Either way, confirm you're looking at the repo on github.com with all the
folders (`apps/`, `packages/`, etc.) visible before continuing.

---

## Step 1 — Open a Codespace

1. On your repository's GitHub page, click the green **`<> Code`** button.
2. Click the **Codespaces** tab (next to "Local").
3. Click **Create codespace on main**.

Wait 30–60 seconds. A full VS Code interface opens in your browser, with
your entire project already loaded on the left, and a terminal available
at the bottom (if not visible: menu → Terminal → New Terminal).

---

## Step 2 — Install dependencies

In the terminal at the bottom of the screen:

```bash
npm install
```

This runs on GitHub's servers, not your computer, so any local `npm`
problems you were having don't apply here. Should complete in under a
minute.

---

## Step 3 — Set up the environment file

```bash
cp .env.example .env
```

The defaults in there are fine for this verification pass — you don't
need to edit anything yet.

---

## Step 4 — Start Postgres

Codespaces includes Docker already. Run:

```bash
docker compose up -d postgres
```

Give it about 10 seconds to finish starting.

---

## Step 5 — The actual verification

This is the step that couldn't be completed anywhere else so far:

```bash
npm run db:generate --workspace=apps/api
```

**Watch what happens here.** If this completes without an error, that
confirms the Prisma 7 setup is correct. If it errors, copy the *entire*
error message and send it back — that's real, actionable signal, not a
sandbox artifact this time, since Codespaces has full internet access.

If generate succeeds, continue:

```bash
npm run typecheck --workspace=apps/api
```

This is the check that's been blocked until now. Clean output here means
the Identity/Auth and Seller modules are genuinely type-safe against the
real database schema — the thing we've been waiting to confirm.

Then, to see it actually running:

```bash
npm run db:migrate --workspace=apps/api
```

(Follow the prompt to name the migration, e.g. `init`.) Then in one
terminal tab:

```bash
npm run dev:api
```

Open a **second terminal** (the `+` icon next to the terminal tabs) and:

```bash
npm run dev:web
```

---

## Step 6 — View the running app

When `dev:web` starts, Codespaces will show a popup: **"Your application
running on port 5173 is available."** Click **Open in Browser**. You
should see the CYVRA BidX page with the Auth and Seller test panels —
register a user, log in, create a seller profile, submit KYC, exactly as
described in the main `README.md`.

---

## Step 7 — When you're done, stop the Codespace

Don't just close the browser tab — that leaves it running and consuming
your free hours. Either:

- Click the **Codespaces** menu (bottom-left corner, or the `<> Code` →
  Codespaces tab on the repo page) → find your codespace → **Stop**, or
- Just leave it — Codespaces auto-stops after 30 minutes of inactivity by
  default.

A stopped Codespace keeps your work saved and costs no compute hours
(only a small amount of storage against your 15GB free storage quota).
You can reopen it anytime from the same **Codespaces** tab to pick up
exactly where you left off — no need to redo Steps 1–4.

---

## What to report back

Whichever of these you get to, that's the useful signal:

- ✅ **Everything in Step 5 succeeded** — real confirmation the Identity
  & Auth and Seller modules are sound. We move to the next module.
- ❌ **`db:generate` or `typecheck` failed** — send the exact error. This
  would be a genuine bug to fix, not a sandbox artifact, and worth fixing
  before building further on top of it.
- ⚠️ **Something in Steps 1–4 didn't work** (Codespace won't open,
  Docker issues, etc.) — also useful, just a different kind of problem
  (GitHub/Codespaces environment issue rather than project code issue).
