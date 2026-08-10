# Fix register “Failed to fetch” on cyvoriq.in

Live site already points at `https://cyvra-auction.onrender.com`.
Browser fails because Render **CORS_ORIGIN** does not allow `https://cyvoriq.in`
(currently only localhost). Register may also 500 if JWT secrets are missing.

## On Render → Cyvra-auction → Environment

Set / update these keys (values only, no quotes):

| Key | Value |
|---|---|
| `CORS_ORIGIN` | `https://cyvoriq.in,https://www.cyvoriq.in` |
| `JWT_ACCESS_SECRET` | long random string (e.g. `openssl rand -base64 48`) |
| `JWT_REFRESH_SECRET` | different long random string |
| `JWT_ACCESS_TTL` | `15m` |
| `JWT_REFRESH_TTL_DAYS` | `30` |
| `NODE_ENV` | `production` |
| `DATABASE_URL` | Neon pooled URL |
| `DIRECT_URL` | Neon direct URL |

After saving env vars, Render redeploys automatically (or click **Manual Deploy**).

## Verify

```bash
curl -sS -X OPTIONS 'https://cyvra-auction.onrender.com/api/v1/auth/register' \
  -H 'Origin: https://cyvoriq.in' \
  -H 'Access-Control-Request-Method: POST' -D - -o /dev/null
```

Expect `access-control-allow-origin: https://cyvoriq.in` (not 500).

Then on `https://cyvoriq.in/register` create the Individual account again.
