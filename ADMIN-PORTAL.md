# Admin portal — staff access

## Entry
- Landing footer (bottom-right blue **Admin** button) → `/admin/login`
- Public marketing section no longer links to Admin/Accounts

## Domains
Only `@cyvoriq.in` and `@cyvoriq.com` may register/sign in as staff.

## Bootstrap
1. Apply migration `20260810030000_admin_portal_staff` on Neon (Codespaces):
```bash
export DATABASE_URL='…pooler…'
export DIRECT_URL='…direct…'
npm run db:migrate:deploy --workspace=apps/api
npm run db:seed --workspace=apps/api
```
2. Open https://cyvoriq.in/admin/register
3. Register **ceo@cyvoriq.com** first (SUPER)
4. Sign in → **Staff emails** → authorize more staff (TECH / ACCOUNTS / SUPER)
5. Those emails register at `/admin/register`

Pre-seeded allowlist: `ceo@cyvoriq.com` (SUPER), `techadmin@cyvoriq.com` (TECH), `admin@cyvoriq.in` (SUPER), `accounts@cyvoriq.in` (ACCOUNTS).

## Desks
| Kind | Dashboard focus |
|---|---|
| SUPER | Full ops + staff allowlist + reports |
| TECH | KYC pending, device verification, evidence activity |
| ACCOUNTS | Wallets credit/debit + financial reports |

## Reports
`/admin/reports` — KYC pending, verification queue, evidence activity, users, wallets, auctions. Download **XLS** or **PDF**.
