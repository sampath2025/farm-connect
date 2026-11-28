import { openDatabase, type Database, type DbHandle } from "./client";

// One database handle per server process. Next.js bundles route handlers and pages separately,
// so the handle lives on globalThis to be shared between them (and to survive hot reloads in dev).
// It opens on first use, not on import, so `next build` workers never open the embedded database:
// PGlite's data directory must only ever be opened by one process at a time.
const globalForDb = globalThis as unknown as { farmConnectDb?: DbHandle };

export function getDbHandle(): DbHandle {
    return (globalForDb.farmConnectDb ??= openDatabase());
}

export const db: Database = new Proxy({} as Database, {
    get(_target, property) {
        const real = getDbHandle().db;
        const value = Reflect.get(real, property, real);
        return typeof value === "function" ? value.bind(real) : value;
    },
});

export type { Database } from "./client";
export * as schema from "./schema";
