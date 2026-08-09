# Admin bootstrap (one-time)

Admin accounts cannot self-register. After the API is connected to Neon:

1. Register any normal user via `/register`, **or** insert a user row.
2. In Neon SQL Editor / Prisma Studio, set that user's `role` to `ADMIN`:

```sql
UPDATE "User" SET role = 'ADMIN' WHERE email = 'you@cyvoriq.in';
```

3. Sign in at `/login` — you will be routed to `/admin`.

Do not expose public admin registration.
