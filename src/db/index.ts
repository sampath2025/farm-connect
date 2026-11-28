import { openDatabase, type DbHandle } from "./client";

// One connection per server process. The global cache survives Next.js hot reloads in dev.
const globalForDb = globalThis as unknown as { farmConnectDb?: DbHandle };

export const dbHandle = globalForDb.farmConnectDb ?? openDatabase();
if (process.env.NODE_ENV !== "production") globalForDb.farmConnectDb = dbHandle;

export const db = dbHandle.db;
export type { Database } from "./client";
export * as schema from "./schema";
