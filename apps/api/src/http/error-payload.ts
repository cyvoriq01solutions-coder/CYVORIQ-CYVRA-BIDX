import { ZodError } from "zod";
import { DomainError } from "../shared/domain-error.js";

/** Maps domain, validation, and unexpected errors to a uniform HTTP payload. */
export function toErrorPayload(err: unknown): {
  status: 400 | 401 | 403 | 404 | 409 | 422 | 500 | 502 | 503;
  body: Record<string, unknown>;
} {
  if (err instanceof DomainError) {
    return {
      status: err.httpStatus as 400 | 401 | 403 | 404 | 409 | 422 | 500 | 502 | 503,
      body: {
        success: false,
        error: { code: err.code, message: err.message },
      },
    };
  }

  if (err instanceof ZodError) {
    return {
      status: 400,
      body: {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Request validation failed.",
          details: err.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
      },
    };
  }

  console.error(err);
  return {
    status: 500,
    body: {
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Something went wrong." },
    },
  };
}
