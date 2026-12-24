import { openDatabase, type Database, type DbHandle } from "@/db/client";
import { farms, listings, users } from "@/db/schema";
import { seed } from "@/db/seed";
import { ensureSlots } from "../slots";

/** A fresh in-memory Postgres with migrations and the sample accounts. */
export async function freshDatabase(): Promise<DbHandle> {
    const handle = openDatabase({ url: "", dataDir: "memory" });
    await handle.migrate();
    await seed(handle.db, new Date("2026-12-01T00:00:00Z"));
    return handle;
}

/** The real side of FarmConnect: a farmer with onions (l-real), an approved delivery partner and open slots. */
export async function addRealFarm(db: Database, now: Date) {
    await db.insert(users).values([
        { id: "real-farmer", name: "Lakshmi", email: "lakshmi@farm.test", role: "farmer" },
        { id: "real-partner", name: "Ravi", email: "ravi@delivery.test", role: "broker", partnerApprovedAt: now },
    ]);
    await db.insert(farms).values({ id: "f-real", ownerId: "real-farmer", name: "Lakshmi's Field", district: "Nizamabad", state: "Telangana" });
    await db.insert(listings).values({ id: "l-real", farmId: "f-real", productId: "p2", title: "Real onions", quantityAvailable: 100, basePricePaise: 4_000, availableFrom: "2026-12-01" });
    await ensureSlots(db, "live", now);
}

/** A signed-up buyer. */
export async function addBuyer(db: Database, id: string, role: "customer" | "restaurant" = "customer") {
    await db.insert(users).values({ id, name: "Meera", email: `${id}@mail.test`, role });
}
