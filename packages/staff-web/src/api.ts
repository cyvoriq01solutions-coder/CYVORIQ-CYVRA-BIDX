import type { ApiResponse } from "@cyvra/shared";

const envObj = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

export const API_URL = envObj.VITE_API_URL ?? "http://localhost:4000";

export class ApiClientError extends Error {
  constructor(
    message: string,
    public code?: string,
    public status?: number,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

type TokenGetter = () => string | null;
type TokenRefresher = () => Promise<string | null>;

let getAccessToken: TokenGetter = () => null;
let refreshAccessToken: TokenRefresher = async () => null;

/** Wires the active portal's token getter and refresh callback into apiFetch. */
export function configureApiAuth(opts: {
  getAccessToken: TokenGetter;
  refreshAccessToken: TokenRefresher;
}): void {
  getAccessToken = opts.getAccessToken;
  refreshAccessToken = opts.refreshAccessToken;
}

async function parseJson<T>(res: Response): Promise<ApiResponse<T>> {
  return (await res.json()) as ApiResponse<T>;
}

/** Executes a typed JSON fetch against API_URL with automatic 401 token refresh. */
export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
  opts: { auth?: boolean; retry?: boolean } = {},
): Promise<T> {
  const { auth = true, retry = true } = opts;
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }

  if (auth) {
    const token = getAccessToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_URL}${path}`, { ...init, headers });

  if (res.status === 401 && auth && retry) {
    const next = await refreshAccessToken();
    if (next) {
      return apiFetch<T>(path, init, { auth, retry: false });
    }
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const json = await parseJson<T>(res);
  if (!res.ok || !json.success) {
    const err = !json.success ? json.error : undefined;
    throw new ApiClientError(
      err?.message ?? `Request failed (${res.status})`,
      err?.code,
      res.status,
    );
  }
  return json.data;
}
