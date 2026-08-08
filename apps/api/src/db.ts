import "./load-env.js";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.js";

// Prisma 7 is Rust-free by default: no native query engine binary, no
// binaries.prisma.sh dependency at runtime. It connects through a driver
// adapter over the standard `pg` driver instead.
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });

// Single shared Prisma client instance for the whole API process.
// Avoids exhausting the Postgres connection pool via multiple instances,
// which matters once this runs under a dev-server watch/reload loop.
export const prisma = new PrismaClient({ adapter });
