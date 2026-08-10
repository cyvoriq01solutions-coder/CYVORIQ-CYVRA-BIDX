# Team testing — open registration (any email)

Registration is **already open to any email**. There is no allowlist.
`orgaanoagrolab@gmail.com` was only the first account you tried while CORS/JWT were being fixed.

Live checks (2026-08-09): random `@example.com` and `@gmail.com` accounts register successfully and are written to Neon.

## Share with the team

**Site:** https://cyvoriq.in  
**API:** https://cyvra-auction.onrender.com  

### Individual (Home) tester
1. Open https://cyvoriq.in/register  
2. Choose **Individual (Home / SOHO)**  
3. Use **any real or test email** (unique each time)  
4. Password ≥ 8 characters  
5. After create → OTP stub: enter `000000` (or the stub code shown)  
6. Profile → fill KYC → **Submit KYC**  
7. Wait for Admin approval, then add a device → upload PDF + photo → submit verification  

### Enterprise tester
Same register page → **Enterprise** → `/corporate` portal (bulk flows are Phase 2-lite).

### Admin tester (one person)
1. Register normally (any email)  
2. In **Neon → SQL Editor**:
```sql
UPDATE "User" SET role = 'ADMIN' WHERE email = 'that-person@email.com';
```
3. Sign out / sign in → lands on `/admin`  
4. Approve KYC queue + device verification  

### Accounts tester (optional)
```sql
UPDATE "User" SET role = 'ACCOUNTS' WHERE email = 'accounts@email.com';
```
→ https://cyvoriq.in/accounts  

## Rules the team should know
- **Email must be unique** — reusing an email shows “already registered”, not a lock to one person  
- **OTP** is a stub (`000000` always works in Phase 1) — not live SMS  
- **Rate limit:** ~20 auth attempts / 15 minutes / IP (normal testing is fine)  
- Render free tier may **cold-start** (~30–60s) on first request after idle  

## Quick health check
```bash
curl -s https://cyvra-auction.onrender.com/health/db
curl -s https://cyvra-auction.onrender.com/api/v1/pricing/grades | head -c 200
```

Both should succeed before a team demo.
