# How to Update Your Repo With a New Package

## The direct answer to "do I upload this on top of my other packages?"

**No — replace, don't layer.** Every package I give you (`cyvra-bidx-*.zip`)
is the **complete, current state of the entire project**, not a small
patch to add on top of the last one. The correct mental model:

> The newest zip *is* the project. Older zips are history, not
> ingredients you combine together.

Concretely: when you get a new package, its contents should **overwrite**
what's already in your GitHub repo, not sit alongside it. You will not
end up with duplicate or conflicting files by doing this — nothing has
ever been renamed or removed between packages so far, only added to or
changed, so a straightforward overwrite is always safe.

---

## Method A — Using git (Codespaces or local, recommended)

This is the same pattern every time, regardless of which package number
you're updating to.

1. Make sure you're inside your cloned repo folder, on the `main` branch,
   with nothing uncommitted (`git status` should say "nothing to commit,
   working tree clean" — if it doesn't, see the note at the bottom of this
   guide before continuing).

2. Unzip the new package **directly over your existing project folder**,
   confirming "yes" to overwrite when prompted:

   ```bash
   unzip -o ~/Downloads/cyvra-bidx-<package-name>.zip -d .
   ```

   The `-o` flag means "overwrite without asking for each file." If
   you're doing this by hand (dragging files in a file browser instead of
   the command line), just extract into the same folder and accept every
   "replace this file?" prompt.

3. Stage everything — this correctly picks up modified files, brand new
   files, and (if it ever happens) deleted files, all in one command:

   ```bash
   git add -A
   git status
   ```

   Read the `git status` output before committing. Lines starting with
   `modified:` and `new file:` are expected and fine. If you see
   `deleted:` for something you didn't expect to lose, stop and ask
   before committing.

4. Commit and push:

   ```bash
   git commit -m "chore: update to <package-name>"
   git push
   ```

5. Done. Refresh the repo page on github.com to confirm.

---

## Method B — Using GitHub's website (no git needed)

If you're not using git commands at all and have been uploading through
the browser:

1. Unzip the new package on your computer.
2. Go to your repo on github.com, click **Add file → Upload files**.
3. Drag the **contents** of the unzipped folder (not the folder itself)
   onto the page — same as the first time.
4. GitHub will show you a list of changed files before you commit. Files
   with the same path as before get **replaced automatically** — you
   don't need to delete anything first.
5. Scroll down, write a commit message (e.g. "Update to landing page
   package"), click **Commit changes**.

---

## How do I know what actually changed in each package?

Check `PROJECT-STATUS.md`, Section 1 ("Delivery log"). Every package has
its own entry listing exactly what was added or changed on top of the
previous one — that's what it's for. You don't need to diff the files
yourself to find out what's new.

---

## One safety note

If you've made any edits of your own directly in the repo (even small
experiments), overwriting will replace those too — nothing keeps your
local changes safe automatically. If you're not sure whether you've
changed anything, run `git status` before Step 2 in Method A. If it
lists modified files you don't recognize as coming from me, either:

- commit them first so they're preserved in git history, or
- tell me what you changed, and I'll fold it into the next package
  properly instead of it getting silently overwritten.

This hasn't come up yet, but worth knowing before it does.
