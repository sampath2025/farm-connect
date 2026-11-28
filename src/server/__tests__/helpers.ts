import { openDatabase, type DbHandle } from "@/db/client";
import { seed } from "@/db/seed";

/** A fresh in-memory Postgres with migrations and demo data. */
export async function freshDatabase(): Promise<DbHandle> {
    const handle = openDatabase({ url: "", dataDir: "memory" });
    await handle.migrate();
    await seed(handle.db, new Date("2026-12-01T00:00:00Z"));
    return handle;
}
