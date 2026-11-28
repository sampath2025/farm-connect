/**
 * npm run db:migrate   apply migrations
 * npm run db:seed      apply migrations, then load demo data if the database is empty
 * npm run db:reset     delete the local embedded database (only when DATABASE_URL is unset)
 */
import { rm } from "node:fs/promises";
import { openDatabase } from "../src/db/client";
import { seed } from "../src/db/seed";

async function main() {
    const command = process.argv[2];

    if (command === "reset") {
        if (process.env.DATABASE_URL) throw new Error("db:reset only deletes the local embedded database.");
        const dir = process.env.PGLITE_DATA_DIR ?? ".data/pglite";
        await rm(dir, { recursive: true, force: true });
        console.log(`Deleted ${dir}`);
        return;
    }

    const handle = openDatabase();
    try {
        await handle.migrate();
        console.log(`Migrations applied (${handle.kind}).`);
        if (command === "seed") {
            const result = await seed(handle.db);
            console.log(result.seeded ? "Demo data loaded." : "Database already has data; seed skipped.");
        }
    } finally {
        await handle.close();
    }
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
