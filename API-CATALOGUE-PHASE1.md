# CYVRA BidX API Catalogue — Phase 1 (Home User)

Base: `{API}/api/v1`  
Auth header: `Authorization: Bearer {accessToken}`

## Auth
| Method | Path | Who | Notes |
|---|---|---|---|
| POST | `/auth/register` | public | roles: INDIVIDUAL, CORPORATE (legacy BUYER/SELLER ok). Returns `otpStub` |
| POST | `/auth/login` | public | |
| POST | `/auth/refresh` | public | body: refreshToken |
| POST | `/auth/logout` | public | body: refreshToken |
| GET | `/auth/me` | auth | |
| POST | `/auth/otp/verify` | auth | stub; accept issued code or `000000` |

## Seller / KYC (Individual Home)
| Method | Path | Who |
|---|---|---|
| POST | `/seller` | INDIVIDUAL, SELLER, CORPORATE |
| GET/PATCH | `/seller/me` | auth |
| POST | `/seller/me/kyc/submit` | auth |
| GET | `/seller/admin/pending` | ADMIN |
| GET | `/seller/:id` | ADMIN |
| POST | `/seller/:id/kyc/approve` | ADMIN |
| POST | `/seller/:id/kyc/reject` | ADMIN |

## Devices + verification
| Method | Path | Who |
|---|---|---|
| POST | `/devices` | INDIVIDUAL, SELLER, CORPORATE |
| GET | `/devices` | owner list |
| GET | `/devices/admin/verification-queue` | ADMIN |
| GET/PATCH | `/devices/:id` | owner/ADMIN |
| POST | `/devices/:id/evidence` | owner — AUDIT_PDF / IMAGE / VIDEO |
| GET | `/devices/:id/evidence` | owner/ADMIN |
| GET | `/devices/:id/evidence/:eid/content` | owner/ADMIN — binary or URL |
| POST | `/devices/:id/images` | owner — legacy URL images |
| POST | `/devices/:id/submit-verification` | owner — requires KYC approved + PDF + image |
| POST | `/devices/:id/review` | ADMIN — AUTHORIZE / REWORK / REJECT |

## Pricing
| Method | Path | Who |
|---|---|---|
| GET | `/pricing/grades` | public |
| PUT | `/pricing/grades` | ADMIN upsert Category×Grade |

## Wallets (pre-escrow) — CYVORIQ Accounts
| Method | Path | Who |
|---|---|---|
| GET | `/wallets/me` | auth |
| GET | `/wallets` | ADMIN, ACCOUNTS |
| GET | `/wallets/:id` | ADMIN, ACCOUNTS |
| POST | `/wallets/adjust` | ADMIN, ACCOUNTS — CREDIT/DEBIT |
| POST | `/wallets/:id/freeze` | ADMIN, ACCOUNTS |
| POST | `/wallets/:id/unfreeze` | ADMIN, ACCOUNTS |

## Auctions
| Method | Path | Who |
|---|---|---|
| POST | `/auctions` | INDIVIDUAL/SELLER/CORPORATE — device must be AUTHORIZED or ACTIVE |
| GET | `/auctions` | auth |
| POST | `/auctions/:id/bids` | INDIVIDUAL or BUYER |

## Neon apply
See `NEON-APPLY.md`. After migrate/push: `npm run db:seed --workspace=apps/api`
