# Exact Render env values (copy-paste)

Your Render build error (`Parameter 'req' implicitly has an 'any' type`) is **not** caused by DATABASE_URL. It is a TypeScript types install issue (fixed in this PR). Still, env paste must be clean.

## DATABASE_URL

Paste **only** this as the value (no quotes, no `#` lines):

```text
postgresql://neondb_owner:npg_kEK1ZTD0osVQ@ep-blue-truth-azu5xusp-pooler.c-3.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require
```

## DIRECT_URL

Paste **only** this as a **separate** env var (no quotes, no `#` lines):

```text
postgresql://neondb_owner:npg_kEK1ZTD0osVQ@ep-blue-truth-azu5xusp.c-3.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require
```

## Do not paste

- `=` at the start
- surrounding `"` quotes
- `# uncomment next line...`
- both URLs into one field
- `DATABASE_URL_UNPOOLED` (Render key must be `DIRECT_URL`)

## Also set on Render

| Key | Value |
|---|---|
| `NODE_ENV` | `production` |
| `JWT_ACCESS_SECRET` | long random string |
| `JWT_REFRESH_SECRET` | different long random string |
| `JWT_ACCESS_TTL` | `15m` |
| `JWT_REFRESH_TTL_DAYS` | `30` |
| `CORS_ORIGIN` | `https://cyvoriq.in,https://www.cyvoriq.in` |

## Build / Start commands

Build:

```text
npm install --include=dev; npm run build
```

Start:

```text
npm start
```

After deploy works, reset the Neon password (it was shared in chat) and update both URLs on Render.
