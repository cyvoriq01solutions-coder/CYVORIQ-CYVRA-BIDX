import { AsyncLocalStorage } from "node:async_hooks";
import type { PrismaClient } from "./generated/prisma/client.js";

// Holds the per-request PrismaClient inside Cloudflare Workers without leaking
// static Node `pg` imports into the Worker bundle.
const prismaAls = new AsyncLocalStorage<PrismaClient>();
let nodeSingleton: PrismaClient | undefined;

export function setNodePrisma(client: PrismaClient): void {
  nodeSingleton = client;
}

export function runWithPrisma<T>(client: PrismaClient, fn: () => Promise<T>): Promise<T> {
  return prismaAls.run(client, fn);
}

export function getPrisma(): PrismaClient {
  const fromAls = prismaAls.getStore();
  if (fromAls) return fromAls;
  if (nodeSingleton) return nodeSingleton;
  throw new Error(
    "Prisma is not initialized. Node: call initNodePrisma(). Worker: wrap fetch in runWithPrisma().",
  );
}

export function tryGetPrisma(): PrismaClient | undefined {
  try {
    return getPrisma();
  } catch {
    return undefined;
  }
}

export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getPrisma();
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
