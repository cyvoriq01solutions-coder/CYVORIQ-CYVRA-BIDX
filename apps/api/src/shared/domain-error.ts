// Base error type for any business-rule violation in any domain module.
// Each module defines its own error codes via a factory object (see
// auth.errors.ts, seller.errors.ts) but they all throw this same class, so
// the error handler in src/middleware/error-handler.ts only needs one
// `instanceof` check to cover every current and future module.
export class DomainError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly httpStatus: number
  ) {
    super(message);
    this.name = "DomainError";
  }
}
