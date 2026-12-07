import type { NextFunction, Request, Response } from "express";
import { toErrorPayload } from "../http/error-payload.js";

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const { status, body } = toErrorPayload(err);
  res.status(status).json(body);
}
