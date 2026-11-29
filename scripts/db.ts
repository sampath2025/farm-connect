/**
 * npm run db:migrate   apply migrations
 * npm run db:seed      apply migrations, then load demo data if the database is empty
 * npm run db:reset     delete the local embedded database (only when DATABASE_URL is unset)
 * npm run db:deploy    used by the Vercel build: apply migrations, and load demo data when
 *                      NEXT_PUBLIC_DEMO_MODE=true. Uses DATABASE_URL_UNPOOLED (Neon's direct
 *                      connection) for migrations when it is set.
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

    if (command === "deploy" && process.env.VERCEL && !process.env.DATABASE_URL) {
        throw new Error("DATABASE_URL is not set. Connect the Neon database to this Vercel project, then redeploy (see docs/deploy.md).");
    }

    const url = command === "deploy" ? (process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL) : undefined;
    const handle = openDatabase({ url });
    try {
        await handle.migrate();
        console.log(`Migrations applied (${handle.kind}).`);
        if (command === "seed" || (command === "deploy" && process.env.NEXT_PUBLIC_DEMO_MODE === "true")) {
            const result = await seed(handle.db);
            console.log(result.seeded ? "Demo accounts loaded." : "Demo accounts already exist; seed skipped.");
        }
    } finally {
        await handle.close();
    }
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
