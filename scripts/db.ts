/**
 * npm run db:migrate   apply migrations
 * npm run db:seed      apply migrations, then load demo data if the database is empty
 * npm run db:reset     delete the local embedded database (only when DATABASE_URL is unset)
 * npm run db:deploy    used by the Vercel build: apply migrations, add the produce list and delivery
 *                      areas, load and tidy the sample accounts when NEXT_PUBLIC_DEMO_MODE=true,
 *                      and make the accounts in ADMIN_EMAILS admins. Uses DATABASE_URL_UNPOOLED (Neon's direct
 *                      connection) for migrations when it is set.
 */
import { rm } from "node:fs/promises";
import { openDatabase } from "../src/db/client";
import { seedCatalogue } from "../src/db/catalogue";
import { ensureSampleDay } from "../src/db/sample-day";
import { seed } from "../src/db/seed";
import { promoteAdmins } from "../src/server/partners";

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
            console.log(result.seeded ? "Sample accounts loaded." : "Sample accounts already exist; seed skipped.");
            if (await ensureSampleDay(handle.db)) console.log("Sample accounts tidied.");
        } else if (command === "deploy") {
            // The produce list and delivery areas are needed with or without the sample accounts.
            await seedCatalogue(handle.db);
        }
        if (command === "deploy") {
            const { listed, promoted } = await promoteAdmins(handle.db);
            if (listed > 0) console.log(`Admins: ${promoted} of ${listed} listed emails have an account.`);
        }
    } finally {
        await handle.close();
    }
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
