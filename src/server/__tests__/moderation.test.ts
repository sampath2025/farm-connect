import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DbHandle } from "@/db/client";
import { listingReports, listings, supportMessages } from "@/db/schema";
import { checkListingText } from "@/lib/listing-rules";
import { deleteAccount } from "../account";
import { createListing, getMarketplaceListings } from "../listings";
import { blockFarm, getBlockedFarms, getReportedListings, getStaffCounts, reportListing, REPORTS_TO_HIDE, resolveReports, unblockFarm } from "../moderation";
import { getOpenMessages, markMessageHandled, MESSAGES_PER_HOUR, sendSupportMessage } from "../support";
import { addBuyer, addRealFarm, freshDatabase } from "./helpers";

let handle: DbHandle;
const NOW = new Date("2026-12-01T06:00:00Z");

beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
    handle = await freshDatabase();
    await addRealFarm(handle.db, NOW);
    for (const id of ["b1", "b2", "b3"]) await addBuyer(handle.db, id);
});
afterEach(async () => {
    vi.useRealTimers();
    await handle.close();
});

const shop = async (viewer: string) => (await getMarketplaceListings(handle.db, viewer, { buyerType: "household" })).map((l) => l.id);

describe("reporting a listing", () => {
    it("hides it from the reporter at once, and from everyone after enough people report it", async () => {
        await reportListing(handle.db, "b1", "l-real", { reason: "wrong", details: "These are potatoes" });
        expect(await shop("b1")).toEqual([]);
        expect(await shop("b2")).toEqual(["l-real"]);

        // The same person again counts once.
        await reportListing(handle.db, "b1", "l-real", { reason: "scam" });
        expect(await shop("b2")).toEqual(["l-real"]);

        await reportListing(handle.db, "b2", "l-real", { reason: "wrong" });
        await reportListing(handle.db, "b3", "l-real", { reason: "unsafe" });
        expect(REPORTS_TO_HIDE).toBe(3);
        await addBuyer(handle.db, "b4");
        expect(await shop("b4")).toEqual([]);
    });

    it("gives staff the reports, and lets them take it down or put it back", async () => {
        await reportListing(handle.db, "b1", "l-real", { reason: "offensive" });
        const [entry] = await getReportedListings(handle.db);
        expect(entry).toMatchObject({ listing: { id: "l-real" }, farm: { name: "Lakshmi's Field" } });
        expect((await getStaffCounts(handle.db)).reports).toBe(1);

        await resolveReports(handle.db, "l-real", "hide");
        expect(await shop("b2")).toEqual([]);
        expect(await getReportedListings(handle.db)).toEqual([]);

        await resolveReports(handle.db, "l-real", "keep");
        expect(await shop("b2")).toEqual(["l-real"]);
    });

    it("refuses reports on a sample listing by a real buyer, on your own listing, or without a reason", async () => {
        await expect(reportListing(handle.db, "b1", "l2", { reason: "wrong" })).rejects.toMatchObject({ code: "not_found" });
        await expect(reportListing(handle.db, "real-farmer", "l-real", { reason: "wrong" })).rejects.toMatchObject({ code: "forbidden" });
        await expect(reportListing(handle.db, "b1", "l-real", { reason: "" })).rejects.toThrow(/Pick a reason/);
    });
});

describe("blocking a farm", () => {
    it("takes its listings out of that buyer's shop only, until they unblock it", async () => {
        await blockFarm(handle.db, "b1", "f-real");
        expect(await shop("b1")).toEqual([]);
        expect(await shop("b2")).toEqual(["l-real"]);
        expect((await getBlockedFarms(handle.db, "b1")).map((f) => f.name)).toEqual(["Lakshmi's Field"]);

        await unblockFarm(handle.db, "b1", "f-real");
        expect(await shop("b1")).toEqual(["l-real"]);
    });
});

describe("in the shared sample accounts", () => {
    it("one visitor's report, block or listing is gone from the shop an hour later", async () => {
        await reportListing(handle.db, "c1", "l2", { reason: "wrong" });
        await blockFarm(handle.db, "c1", "f-u4");
        const mine = await createListing(handle.db, "u1", "f-u1", { productId: "p2", title: "Visitor's onions", quantityAvailable: 5, basePricePaise: 4_000, availableFrom: "2026-12-01" });
        await handle.db.update(listings).set({ createdAt: NOW }).where(eq(listings.id, mine.id));
        const now = await shop("c1");
        expect(now).toContain(mine.id);
        expect(now).not.toContain("l2");
        expect(now).not.toContain("l3");

        vi.setSystemTime(new Date(NOW.getTime() + 61 * 60_000));
        const later = await shop("c1");
        expect(later).toHaveLength(12);
        expect(later).not.toContain(mine.id);
        expect(await getBlockedFarms(handle.db, "c1")).toEqual([]);
    });

    it("no number of reports empties the sample shop", async () => {
        for (const visitor of ["c1", "c2", "u2", "u5"]) await reportListing(handle.db, visitor, "l2", { reason: "wrong" });
        const [onions] = await handle.db.select().from(listings).where(eq(listings.id, "l2"));
        expect(onions.hiddenAt).toBeNull();
        expect(await getReportedListings(handle.db)).toEqual([]);
    });
});

describe("what can be written in a listing", () => {
    it.each(["Fresh tomatoes, harvested 5.30 am", "Sona Masoori, 25 kg bag at 1,250", "Picked today.In stock till Friday", "Sesame and rapeseed, shiitake too", "Grown on 2 acres, 3000 kg this season"])("allows: %s", (text) => {
        expect(checkListingText(text)).toBeNull();
    });
    it.each(["Call 98480 12345", "WhatsApp +91-9848012345", "see www.farm.com", "mail me@farm.com", "order at onions.co.in"])("keeps contact details out: %s", (text) => {
        expect(checkListingText(text)).toMatch(/phone numbers, emails and links/);
    });
    it("refuses abuse and things that aren't produce, wherever they are written", async () => {
        expect(checkListingText("these SHIT onions")).toMatch(/isn't allowed/);
        expect(checkListingText("Homemade toddy")).toMatch(/only for fresh produce/);
        await expect(
            createListing(handle.db, "real-farmer", "f-real", { productId: "p2", title: "Onions", description: "Call 9848012345", quantityAvailable: 5, basePricePaise: 4_000, availableFrom: "2026-12-01" })
        ).rejects.toMatchObject({ code: "invalid_input" });
    });
});

describe("writing to FarmConnect", () => {
    const message = { name: "Meera", email: "Meera@mail.test", topic: "privacy", message: "Please send me a copy of my data." };

    it("keeps the message until staff deal with it", async () => {
        await sendSupportMessage(handle.db, message, null);
        const [open] = await getOpenMessages(handle.db);
        expect(open).toMatchObject({ email: "meera@mail.test", topic: "privacy" });
        await markMessageHandled(handle.db, open.id);
        expect(await getOpenMessages(handle.db)).toEqual([]);
    });

    it("takes a few an hour from one address, and checks what's written", async () => {
        for (let i = 0; i < MESSAGES_PER_HOUR; i++) await sendSupportMessage(handle.db, message, null);
        await expect(sendSupportMessage(handle.db, message, null)).rejects.toMatchObject({ code: "too_many" });
        await expect(sendSupportMessage(handle.db, { ...message, email: "not-an-email" }, null)).rejects.toThrow(/email/);
        await expect(sendSupportMessage(handle.db, { ...message, message: "hi" }, null)).rejects.toThrow(/little more/);
        await sendSupportMessage(handle.db, message, null, new Date(NOW.getTime() + 61 * 60_000));
    });
});

describe("deleting an account", () => {
    it("takes the person's reports, blocks and messages with it", async () => {
        await reportListing(handle.db, "b1", "l-real", { reason: "wrong" });
        await blockFarm(handle.db, "b1", "f-real");
        await sendSupportMessage(handle.db, { name: "Meera", email: "b1@mail.test", topic: "other", message: "Hello there, a question." }, "b1");
        await deleteAccount(handle.db, "b1");
        expect(await handle.db.select().from(listingReports)).toEqual([]);
        expect(await getBlockedFarms(handle.db, "b1")).toEqual([]);
        expect(await handle.db.select().from(supportMessages)).toEqual([]);
    });
});
