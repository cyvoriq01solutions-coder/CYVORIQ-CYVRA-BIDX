import { AsyncLocalStorage } from "node:async_hooks";
import { Buffer } from "node:buffer";

export interface R2ObjectBodyLike {
  arrayBuffer(): Promise<ArrayBuffer>;
  httpMetadata?: { contentType?: string };
}

export interface R2BucketLike {
  put(
    key: string,
    value: Uint8Array | ArrayBuffer | string,
    options?: { httpMetadata?: { contentType?: string } },
  ): Promise<unknown>;
  get(key: string): Promise<R2ObjectBodyLike | null>;
  delete(key: string): Promise<void>;
}

const bucketStorage = new AsyncLocalStorage<R2BucketLike | undefined>();

/** Executes a Worker request or cron invocation with optional R2 evidence bucket context. */
export function runWithEvidenceBucket<T>(
  bucket: R2BucketLike | undefined,
  fn: () => Promise<T>,
): Promise<T> {
  return bucketStorage.run(bucket, fn);
}

/** Returns the active Cloudflare R2 bucket if configured on this environment. */
export function getEvidenceBucket(): R2BucketLike | undefined {
  return bucketStorage.getStore();
}

/** Stores base64 evidence bytes in R2 when bound, otherwise falls back cleanly to Postgres storage. */
export async function storeEvidenceBytes(input: {
  key: string;
  base64: string;
  contentType: string;
}): Promise<{ r2Key: string | null; dataBase64: string | null }> {
  const bucket = getEvidenceBucket();
  if (!bucket) {
    return { r2Key: null, dataBase64: input.base64 };
  }
  const bytes = Uint8Array.from(Buffer.from(input.base64, "base64"));
  await bucket.put(input.key, bytes, { httpMetadata: { contentType: input.contentType } });
  return { r2Key: input.key, dataBase64: null };
}

/** Reads evidence binary bytes from Cloudflare R2 when r2Key is set, otherwise from Postgres base64. */
export async function loadEvidenceBytes(row: {
  r2Key?: string | null;
  dataBase64?: string | null;
}): Promise<Uint8Array | null> {
  if (row.r2Key) {
    const bucket = getEvidenceBucket();
    if (bucket) {
      const obj = await bucket.get(row.r2Key);
      if (obj) {
        return new Uint8Array(await obj.arrayBuffer());
      }
    }
  }
  if (row.dataBase64) {
    return new Uint8Array(Buffer.from(row.dataBase64, "base64"));
  }
  return null;
}
