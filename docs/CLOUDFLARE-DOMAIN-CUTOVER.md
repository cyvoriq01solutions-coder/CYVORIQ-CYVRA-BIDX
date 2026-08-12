# Domain cutover: point cyvoriq.in at Cloudflare Worker + remove Netlify

Do this **after** workers.dev works and register/login succeed on:

https://cyvra-auction.cyvoriq01solutions.workers.dev/register

**Worker name:** `cyvra-auction`  
**Account:** https://dash.cloudflare.com/0351f92a50425a40f695976175c7d3a6/home  

Your DNS is already on Cloudflare nameservers (`bristol` / `jacob`).  
The remaining job is: **attach the domain to the Worker** and **remove Netlify / old hosting**.

---

## Part A — Confirm Worker is healthy (2 minutes)

1. Open https://cyvra-auction.cyvoriq01solutions.workers.dev  
2. Open `/register` → create a **new** test user (use a fresh email).  
3. Login must work.

If register still says “Something went wrong”, stop and fix API/DB first (admin migration / Render logs). Domain cutover will not fix that.

---

## Part B — Attach custom domains to the Worker

1. Cloudflare dashboard → **Workers & Pages** → open Worker **`cyvra-auction`**.  
2. Go to **Settings** → **Domains & Routes** (sometimes labeled **Triggers** → **Custom Domains**).  
3. Click **Add** / **Add Custom Domain**.  
4. Add:
   - `cyvoriq.in`
   - `www.cyvoriq.in`
5. Wait until status = **Active** (HTTPS certificate issued).

### If Cloudflare says “domain already in use”

The hostname is still assigned to an old **Pages** project or old Worker:

1. Workers & Pages → find the old **Pages** / other project using `cyvoriq.in` or `www`.  
2. Remove those custom domains from the old project.  
3. Come back to Worker `cyvra-auction` and add them again.

---

## Part C — DNS records (A / CNAME) — what you should see

Go to: **Websites** → **cyvoriq.in** → **DNS** → **Records**.

### Goal

Traffic for apex + www must be served by Worker **`cyvra-auction`**, not Netlify, not LiteSpeed, not an old host.

### Typical correct end state (Cloudflare-managed)

After Custom Domains are Active, Cloudflare usually manages the Worker routing. In DNS you commonly see **proxied** (orange cloud) records such as:

| Type | Name | Content / Target | Proxy status |
|---|---|---|---|
| **A** | `@` (cyvoriq.in) | Cloudflare anycast IPs (e.g. `104.21.x.x`, `172.67.x.x`) **or** as CF instructs | Proxied (orange) |
| **CNAME** | `www` | `cyvoriq.in` **or** a Cloudflare target shown in UI | Proxied (orange) |

Your zone already resolves to Cloudflare IPs — that is normal when proxied.

### Records to REMOVE or STOP using

Delete or disable records that still point to old hosts:

| Bad target examples | Why remove |
|---|---|
| `*.netlify.app` CNAME | Old Netlify frontend |
| Netlify A/AAAA load-balancer IPs | Old Netlify |
| LiteSpeed / cPanel / VPS public IP (non-CF) | Old static hosting |
| Random A records to previous server | Wrong origin |

**Do not** add a Netlify CNAME again.

### Apex (`@`) notes

- Prefer letting **Worker Custom Domain** set/keep apex correctly.  
- If you manually edit apex A records, keep **Proxy = DNS only** only if Cloudflare support/docs tell you to; normally keep **Proxied**.  
- Avoid pointing apex A to a random VPS IP.

### www notes

Preferred simple setup:

```text
Type: CNAME
Name: www
Target: cyvoriq.in
Proxy: Proxied
```

Or whatever target the Worker Custom Domain screen shows.

---

## Part D — Optional: force one canonical host

Pick one primary URL (recommended: `https://cyvoriq.in`).

Cloudflare → **cyvoriq.in** website → **Rules** → **Redirect Rules** (or Bulk Redirects):

Example: redirect `www.cyvoriq.in/*` → `https://cyvoriq.in/$1` (301).

Keep **both** origins in Render `CORS_ORIGIN` if both stay reachable during transition:

```text
https://cyvoriq.in,https://www.cyvoriq.in,https://cyvra-auction.cyvoriq01solutions.workers.dev
```

After cutover is stable you can drop `workers.dev` from CORS if you want.

---

## Part E — Render CORS (must match the browser URL)

Render → API service → Environment → `CORS_ORIGIN`:

```text
https://cyvoriq.in,https://www.cyvoriq.in,https://cyvra-auction.cyvoriq01solutions.workers.dev
```

Save → wait for redeploy.

---

## Part F — Remove Netlify (only after domain works)

1. Open Netlify dashboard.  
2. Open the old cyvoriq site.  
3. **Domain management**: remove `cyvoriq.in` / `www.cyvoriq.in` if still listed.  
4. **Site configuration** → **Build & deploy** → stop auto-publishing **or** **Delete site**.  
5. Revoke Netlify GitHub app access for this repo (optional but cleaner): GitHub → Settings → Applications → Netlify → remove repo access.  
6. Tell the agent: “Netlify removed” so `netlify.toml` can be deleted from the repo.

**Keep:** GitHub, Cloudflare Worker, Render API, Neon DB.

---

## Part G — Final verification checklist

```text
[ ] https://cyvra-auction.cyvoriq01solutions.workers.dev/register works
[ ] Custom domains Active on Worker cyvra-auction
[ ] No Netlify CNAMEs left in Cloudflare DNS
[ ] https://cyvoriq.in loads current site (not old LiteSpeed/Netlify page)
[ ] https://cyvoriq.in/register works
[ ] Hard refresh /register does not 404
[ ] Create new user + login on https://cyvoriq.in succeeds
[ ] https://www.cyvoriq.in either works or redirects to apex
[ ] Netlify site disabled/deleted
```

### Quick browser DevTools check

On https://cyvoriq.in/register → Network tab → register request:

- Should go to `https://cyvra-auction.onrender.com/...`
- Status 200/201 success (or clear validation error), **not** CORS failure

---

## What you do NOT change

| Item | Action |
|---|---|
| Neon DB | Keep |
| Render API service | Keep |
| GitHub repo | Keep |
| Cloudflare nameservers | Keep (already correct) |
| Worker name | Keep `cyvra-auction` |

---

## Order of operations (simple)

1. Fix register on **workers.dev**  
2. Add Custom Domains on Worker  
3. Clean DNS (remove Netlify/old host targets)  
4. Test **cyvoriq.in** register/login  
5. Delete Netlify  
6. Tell agent to remove `netlify.toml`
