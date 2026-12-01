import "server-only";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// One Prisma client per server process. In development, hot reloads would otherwise
// open a new connection pool on every change.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local and fill in your Supabase details.");
  }
  // Supabase's pooled connection (Supavisor, transaction mode) is used at runtime. Supavisor and the
  // network drop idle connections silently; reusing one of those made a request hang for about
  // 30 seconds before failing. So: close our own idle connections early, keep live ones alive,
  // and give up quickly instead of hanging.
  const pool = new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 5_000,
    query_timeout: 15_000,
  });
  // A connection that dies while idle is simply discarded; without this listener it would crash the process.
  pool.on("error", (err) => console.warn("[db] idle connection closed:", err.message));
  return new PrismaClient({ adapter: new PrismaPg(pool) });
}

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
