import type { NextFunction, Request, Response } from "express";
import { AuthErrors } from "../auth.errors.js";
import { verifyAccessToken, type AccessTokenPayload } from "../tokens.js";

// Augment Express's Request type so req.user is typed everywhere it's used,
// instead of every route handler re-casting `req as any`.
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AccessTokenPayload;
    }
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    throw AuthErrors.missingToken();
  }

  const token = header.slice("Bearer ".length);
  try {
    req.user = verifyAccessToken(token);
    next();
  } catch {
    throw AuthErrors.invalidToken();
  }
}
