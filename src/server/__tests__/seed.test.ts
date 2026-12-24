import { verifyPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { openDatabase, type DbHandle } from "@/db/client";
import { accounts, users } from "@/db/schema";
import { seed } from "@/db/seed";
import { DEMO_PIN } from "@/lib/demo";

let handle: DbHandle;
afterEach(async () => {
    await handle.close();
});

async function emptyDatabase() {
    handle = openDatabase({ url: "", dataDir: "memory" });
    await handle.migrate();
    return handle.db;
}

describe("demo seed", () => {
    it("adds the demo logins to a database that already has a real account", async () => {
        const db = await emptyDatabase();
        await db.insert(users).values({ id: "real-1", name: "Real Farmer", email: "real@farm.in", role: "farmer" });

        expect(await seed(db)).toEqual({ seeded: true });

        const [account] = await db.select().from(accounts).where(eq(accounts.userId, "u2"));
        expect(await verifyPassword({ hash: account.password!, password: DEMO_PIN })).toBe(true);
        expect(await db.select().from(users)).toHaveLength(9);
    });

    it("does nothing the second time", async () => {
        const db = await emptyDatabase();
        await seed(db);
        expect(await seed(db)).toEqual({ seeded: false });
    });

    it("stops if a real account already uses a demo email", async () => {
        const db = await emptyDatabase();
        await db.insert(users).values({ id: "real-2", name: "Someone", email: "chef@example.com", role: "restaurant" });
        await expect(seed(db)).rejects.toThrow(/chef@example.com/);
    });
});
