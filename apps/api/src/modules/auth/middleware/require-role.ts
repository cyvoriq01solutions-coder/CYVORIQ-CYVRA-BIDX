import type { NextFunction, Request, Response } from "express";
import type { UserRole } from "../../../generated/prisma/client.js";
import { AuthErrors } from "../auth.errors.js";

// Usage in a future module, e.g. apps/api/src/modules/auction/auction.routes.ts:
//   router.post("/auctions", requireAuth, requireRole("SELLER", "CORPORATE"), createAuction)
export function requireRole(...allowed: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      // requireAuth must run first; this is a wiring bug if it fires.
      throw AuthErrors.missingToken();
    }
    if (!allowed.includes(req.user.role)) {
      throw AuthErrors.forbidden();
    }
    next();
  };
}
