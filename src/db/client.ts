import { PGlite } from "@electric-sql/pglite";
import type { ExtractTablesWithRelations } from "drizzle-orm";
import { drizzle as drizzleNodePg } from "drizzle-orm/node-postgres";
import { migrate as migrateNodePg } from "drizzle-orm/node-postgres/migrator";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import * as schema from "./schema";

export type Schema = typeof schema;
export type Database = PgDatabase<PgQueryResultHKT, Schema, ExtractTablesWithRelations<Schema>>;

export interface DbHandle {
    db: Database;
    kind: "postgres" | "pglite";
    migrate: () => Promise<void>;
    close: () => Promise<void>;
}

const migrationsFolder = path.join(process.cwd(), "drizzle");

/**
 * Opens a database connection.
 * - With DATABASE_URL set: a real Postgres server (Neon, Supabase, local Docker...).
 * - Without it: an embedded Postgres (PGlite) stored in `dataDir`, or in memory when `dataDir` is "memory".
 *   This lets the app and tests run with no account or server.
 */
export function openDatabase(options: { url?: string; dataDir?: string } = {}): DbHandle {
    const url = options.url ?? process.env.DATABASE_URL;

    if (url) {
        const pool = new Pool({ connectionString: url });
        const db = drizzleNodePg(pool, { schema, casing: "snake_case" });
        return {
            db: db as unknown as Database,
            kind: "postgres",
            migrate: () => migrateNodePg(db, { migrationsFolder }),
            close: () => pool.end(),
        };
    }

    const dataDir = options.dataDir ?? process.env.PGLITE_DATA_DIR ?? ".data/pglite";
    let client: PGlite;
    if (dataDir === "memory") {
        client = new PGlite();
    } else {
        const dir = path.resolve(dataDir);
        mkdirSync(dir, { recursive: true });
        client = new PGlite(dir);
    }
    const db = drizzlePglite(client, { schema, casing: "snake_case" });
    return {
        db: db as unknown as Database,
        kind: "pglite",
        migrate: () => migratePglite(db, { migrationsFolder }),
        close: () => client.close(),
    };
}
