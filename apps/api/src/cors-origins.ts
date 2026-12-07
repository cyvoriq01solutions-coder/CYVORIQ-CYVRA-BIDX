export const DEFAULT_CORS_ORIGINS = [
  "https://www.cyvoriq.in",
  "https://cyvoriq.in",
  "https://cyvoriq-web.pages.dev",
  "https://admin.cyvoriq.in",
  "https://accounts.cyvoriq.in",
  "https://cyvoriq-admin.pages.dev",
  "https://cyvoriq-accounts.pages.dev",
  "https://cyvra-bidx-web-staging.cyvoriq01solutions.workers.dev",
  "https://cyvoriq-admin-staging.pages.dev",
  "https://cyvoriq-accounts-staging.pages.dev",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:43173",
  "http://localhost:43173",
  "http://127.0.0.1:43174",
  "http://localhost:43174",
  "http://127.0.0.1:43175",
  "http://localhost:43175",
];

/** Merges built-in portal origins with any comma-separated CORS_ORIGIN overrides. */
export function resolveCorsOrigins(extra?: string): string[] {
  return [
    ...new Set([
      ...DEFAULT_CORS_ORIGINS,
      ...(extra ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    ]),
  ];
}
