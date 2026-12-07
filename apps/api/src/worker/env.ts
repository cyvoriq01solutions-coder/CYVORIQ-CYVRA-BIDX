import type { R2BucketLike } from "./storage.js";

export interface WorkerEnv {
  DATABASE_URL?: string;
  JWT_ACCESS_SECRET?: string;
  JWT_REFRESH_SECRET?: string;
  JWT_ACCESS_TTL?: string;
  JWT_REFRESH_TTL_DAYS?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM?: string;
  RESEND_FROM_EMAIL?: string;
  CORS_ORIGIN?: string;
  ERASE_WEBHOOK_SECRET?: string;
  EVIDENCE_BUCKET?: R2BucketLike;
}

const ENV_KEYS: ReadonlyArray<Exclude<keyof WorkerEnv, "EVIDENCE_BUCKET">> = [
  "DATABASE_URL",
  "JWT_ACCESS_SECRET",
  "JWT_REFRESH_SECRET",
  "JWT_ACCESS_TTL",
  "JWT_REFRESH_TTL_DAYS",
  "RESEND_API_KEY",
  "RESEND_FROM",
  "RESEND_FROM_EMAIL",
  "CORS_ORIGIN",
  "ERASE_WEBHOOK_SECRET",
];

/** Mirrors Worker env bindings into process.env for shared Node/Worker modules. */
export function applyWorkerEnv(env: WorkerEnv): void {
  for (const key of ENV_KEYS) {
    const value = env[key];
    if (typeof value === "string" && value.length > 0) {
      process.env[key] = value;
    }
  }
}
