# CYVORIQ Home User — Phase 1 Freeze

**Status:** FROZEN (2026-08-09)  
**Audience:** Individual (Home / SOHO — single device). Corporate deferred to Phase 2.

## Decisions locked with product owner

| # | Decision |
|---|---|
| 1 | Auth = email/password now; **OTP stub** (UI + API ready, not live SMS) |
| 2 | CYVRA Erase™ / XCQC™ = **Coming soon** download placeholders; seller **uploads audit PDF** |
| 3 | Audit evidence = **PDF only** |
| 4 | Tentative price range = **Category × Grade table default**, admin may **override** per device |
| 5 | Authorize on **remote review** of media + report; **physical verification** = optional admin flag |
| 6 | Roles = **Individual** (Home/SOHO) and **Corporate** (bulk). No separate retail seller vs buyer personas for Home — one Individual account can sell a device and later bid |
| 7 | Landing = **light trust** (India B2B), navy/cyan, **logo prominent** |
| 8 | **Wallet** (pre-escrow) with separate **CYVORIQ Accounts** admin panel |

## Home Individual journey (Phase 1)

1. Landing → Register as Individual  
2. Email/password (+ OTP stub step)  
3. Complete KYC → Admin approve  
4. Dashboard unlocked  
5. Add device details  
6. Tools hub (Erase / XCQC placeholders)  
7. Upload audit PDF + photos + video reference  
8. Submit for verification  
9. Admin remote review → grade + price range (+ optional physical flag)  
10. Authorize for auction **or** rework/reject  
11. Seller sees grade + tentative price range; may request/monitor auction  

## Out of Phase 1

- Live SMS OTP provider  
- Real Erase/XCQC binaries  
- Escrow / logistics / settlement (wallet is interim)  
- Corporate bulk lots  
- Full in-portal 64-parameter checklist UI  

## Roles

| Role | Portal |
|---|---|
| `INDIVIDUAL` | `/app` Home portal |
| `CORPORATE` | `/corporate` |
| `ADMIN` | `/admin` ops (KYC, verification) |
| `ACCOUNTS` | `/accounts` CYVORIQ Accounts (wallets) |
| Legacy `SELLER`/`BUYER` | Treated as Individual-capable for compatibility |

## Success criteria

Seller can complete journey through **Admin Authorize** and see **grade + price range**. Wallet exists for Individuals/Corporate with Accounts admin credit/debit. Escrow integration later replaces settlement path.
