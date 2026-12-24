/**
 * Walks every role through the built app over HTTP, the way a phone would: pages, sign-in cookies and
 * server actions. Needs a running production build and its database.
 *
 *   npm run build && npm start     (with DATABASE_URL, AUTH_SECRET and BETTER_AUTH_URL set)
 *   E2E_URL=http://localhost:3000 node scripts/e2e.mjs
 *
 * It creates accounts and orders, so it refuses to run against anything but this computer.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import pg from "pg";

const BASE = process.env.E2E_URL ?? "http://localhost:3000";
if (!["localhost", "127.0.0.1"].includes(new URL(BASE).hostname)) throw new Error("The end-to-end check creates data, so it only runs against localhost.");
const TERMS_VERSION = /TERMS_VERSION = "([^"]+)"/.exec(readFileSync("src/lib/terms.ts", "utf8"))[1];
const SAMPLE_PIN = /DEMO_PIN = "(\d{4})"/.exec(readFileSync("src/lib/demo.ts", "utf8"))[1];

const manifest = JSON.parse(readFileSync(".next/server/server-reference-manifest.json", "utf8"));
const actionIds = Object.fromEntries(Object.entries(manifest.node).map(([id, entry]) => [entry.exportedName, id]));
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const row = async (sql, ...values) => (await db.query(sql, values)).rows[0];

const run = Date.now().toString(36);
let checks = 0;
const step = async (name, body) => {
    await body();
    checks += 1;
    console.log(`ok ${checks} ${name}`);
};

let phones = 0;
/** One phone: its own cookies and address, and nothing shared with the next. */
function phone() {
    const jar = new Map();
    const address = `10.0.0.${(phones += 1)}`;
    const send = async (path, init = {}) => {
        const response = await fetch(BASE + path, {
            redirect: "manual",
            ...init,
            headers: { origin: BASE, "x-forwarded-for": address, cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "), ...init.headers },
        });
        for (const cookie of response.headers.getSetCookie()) {
            const [pair] = cookie.split(";");
            const at = pair.indexOf("=");
            if (/max-age=0/i.test(cookie)) jar.delete(pair.slice(0, at));
            else jar.set(pair.slice(0, at), pair.slice(at + 1));
        }
        return response;
    };
    const post = (path, body) => send(`/api/auth${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return {
        async page(path, { status = 200, has = [], hasNot = [] } = {}) {
            const response = await send(path);
            const html = (await response.text()).replaceAll("<!-- -->", "").replaceAll("&#x27;", "'").replaceAll("&amp;", "&");
            assert.equal(response.status, status, `${path} answered ${response.status}`);
            // Only what a person sees: scripts carry other text.
            const text = html.replace(/<script[\s\S]*?<\/script>/g, "");
            for (const part of has) assert.ok(text.includes(part), `${path} should say "${part}"`);
            for (const part of hasNot) assert.ok(!text.includes(part), `${path} should not say "${part}"`);
            return text;
        },
        async redirect(path, to) {
            const response = await send(path);
            assert.ok([303, 307, 308].includes(response.status), `${path} answered ${response.status}, expected a redirect`);
            assert.equal(response.headers.get("location").replace(BASE, ""), to);
        },
        async signIn(email, pin) {
            const response = await post("/sign-in/email", { email, password: pin });
            return response.status;
        },
        async signUp(body) {
            const response = await post("/sign-up/email", { termsVersion: TERMS_VERSION, ...body });
            assert.equal(response.status, 200, `sign-up answered ${response.status}: ${await response.clone().text()}`);
            return (await response.json()).user;
        },
        auth: post,
        signOut: () => post("/sign-out", {}),
        /** Calls a server action the way the page does, and returns what the page would get. */
        async act(path, name, ...args) {
            assert.ok(actionIds[name], `no server action called ${name}`);
            const response = await send(path, { method: "POST", headers: { "next-action": actionIds[name], "content-type": "text/plain;charset=UTF-8", accept: "text/x-component" }, body: JSON.stringify(args) });
            const text = await response.text();
            if (response.headers.get("x-action-redirect")) return { redirect: response.headers.get("x-action-redirect") };
            assert.equal(response.status, 200, `${name} answered ${response.status}`);
            const line = text.split("\n").find((l) => /^[0-9a-f]+:\{"ok":/.test(l));
            assert.ok(line, `${name} gave no answer: ${text.slice(0, 200)}`);
            return JSON.parse(line.slice(line.indexOf(":") + 1));
        },
    };
}

const ok = (result) => {
    assert.equal(result.ok, true, result.error);
    return result.data;
};
const refused = (result, pattern) => {
    assert.equal(result.ok, false, "expected this to be refused");
    assert.match(result.error, pattern);
};

// --- Anyone ---

await step("public pages open without signing in", async () => {
    const visitor = phone();
    await visitor.page("/", { has: ["Fresh from the farm", "Look around first", "Contact us"], hasNot: ["demo"] });
    await visitor.page("/login", { has: ["Sign in", "Forgot your PIN?", "sample account"] });
    await visitor.page("/login?mode=create", { has: ["What do you want to do?", "agree to the"] });
    await visitor.page("/forgot-password", { has: ["Recovery code"] });
    await visitor.page("/privacy", { has: ["SamBhu Labs", "How long we keep it", "/contact"] });
    await visitor.page("/terms", { has: ["Rules for listings", "Reporting and blocking"] });
    await visitor.page("/help", { has: ["Where do you deliver?"] });
    await visitor.page("/delete-account", { has: ["How to delete it", "What is kept"] });
    await visitor.page("/contact", { has: ["Send message"] });
    await visitor.page("/offline.html", { has: ["You're offline"] });
    await visitor.page("/no-such-page", { status: 404, has: ["We couldn't find that page"] });
    await visitor.redirect("/vertical-farming", "/help");
    const worker = await fetch(`${BASE}/sw.js`);
    assert.match(worker.headers.get("cache-control"), /no-cache/);
});

await step("signed-out visitors are sent to sign in", async () => {
    const visitor = phone();
    for (const path of ["/shop", "/restaurant", "/farmer", "/broker", "/admin", "/account"]) {
        const response = await fetch(BASE + path, { redirect: "manual" });
        assert.equal(response.status, 307, path);
        assert.match(response.headers.get("location"), /\/login\?next=/);
    }
    assert.match((await visitor.act("/shop", "placeOrderAction", {})).redirect ?? "", /\/login/);
});

// --- The sample accounts, as a store reviewer would use them ---

const reviewer = phone();
await step("a reviewer signs in by typing the sample email and PIN", async () => {
    assert.equal(await reviewer.signIn("priya@example.com", "0000"), 401);
    assert.equal(await reviewer.signIn("priya@example.com", SAMPLE_PIN), 200);
    await reviewer.redirect("/", "/shop");
    await reviewer.page("/shop", { has: ["Sample account", "Ankapur Red Onions", "Ready-made boxes", "Account"] });
    await reviewer.page("/shop?q=onion", { has: ["Ankapur Red Onions"], hasNot: ["Organic Potatoes"] });
    await reviewer.page("/shop?q=zzz", { has: ["Nothing matches that right now"] });
    await reviewer.page("/shop/rice", { has: ["Sona Masoori Rice, 25 kg bag"] });
    await reviewer.page("/account", { has: ["Delete your account", "can't be deleted", "Privacy policy"], hasNot: ["Change PIN"] });
});

let sampleOrder;
await step("a sample home order goes from basket to the door", async () => {
    await reviewer.page("/shop/checkout");
    const slot = await row(`select id, starts_at from delivery_slot where sample and zone_id = 'z-nzb' and starts_at > now() + interval '30 hours' order by starts_at limit 1`);
    assert.ok(slot, "checkout should have opened slots");
    const fresh = ok(await reviewer.act("/shop/checkout", "refreshCartAction", ["l2", "l6"]));
    assert.equal(fresh.length, 2);
    const order = { items: [{ listingId: "l2", quantity: 2 }, { listingId: "l6", quantity: 3 }], deliveryAddressId: "a-c1b", deliverySlotId: slot.id };
    refused(await reviewer.act("/shop/checkout", "placeOrderAction", { ...order, expectedTotalPaise: 1 }), /new total/);
    sampleOrder = ok(await reviewer.act("/shop/checkout", "placeOrderAction", { ...order, notes: "typed by a visitor", phone: "9848012345" })).orderId;
    const saved = await row(`select notes, delivery_code from "order" where id = $1`, sampleOrder);
    assert.equal(saved.notes, null);
    await reviewer.page(`/shop/orders/${sampleOrder}?new=1`, { has: ["Your order is placed", saved.delivery_code, "Cancel order"] });

    const partner = phone();
    assert.equal(await partner.signIn("broker@example.com", SAMPLE_PIN), 200);
    await partner.page("/broker", { has: ["Open orders", "Farmers to pay", "Indur Spice Kitchen"] });
    await partner.page("/broker/run", { has: ["Farm pickups"] });
    ok(await partner.act("/broker", "advanceOrderAction", sampleOrder, "confirmed"));
    refused(await reviewer.act("/shop/orders", "cancelOrderAction", sampleOrder), /./);
    ok(await partner.act("/broker", "advanceOrderAction", sampleOrder, "out_for_delivery"));
    refused(await partner.act("/broker", "advanceOrderAction", sampleOrder, "delivered", saved.delivery_code === "0000" ? "1111" : "0000"), /code/i);
    ok(await partner.act("/broker", "advanceOrderAction", sampleOrder, "delivered", saved.delivery_code));
    await reviewer.page(`/shop/orders/${sampleOrder}`, { has: ["Delivered", "Order again"] });
    assert.equal(ok(await reviewer.act("/shop/orders", "reorderAction", sampleOrder)).lines.length, 2);
});

await step("a sample restaurant orders for the morning route, then cancels", async () => {
    const chef = phone();
    await chef.signIn("chef@example.com", SAMPLE_PIN);
    await chef.page("/restaurant", { has: ["Order for your kitchen", "Kitchen staples box"] });
    await chef.page("/restaurant/checkout");
    const { orderId } = ok(await chef.act("/restaurant/checkout", "placeOrderAction", { items: [{ listingId: "l2", quantity: 25 }], deliveryAddressId: "a-u2" }));
    await chef.page(`/restaurant/orders/${orderId}`, { has: ["Waiting for confirmation"] });
    ok(await chef.act("/restaurant/orders", "cancelOrderAction", orderId));
    await chef.page("/restaurant/orders", { has: ["Cancelled"] });
});

await step("a sample farmer lists a harvest, changes it and takes it off sale", async () => {
    const farmer = phone();
    await farmer.signIn("kisan@example.com", SAMPLE_PIN);
    await farmer.page("/farmer", { has: ["Ankapur Rythu Farms", "Harvest for tomorrow", "Your produce", "Payments"] });
    const listing = { productId: "p20", title: "Vine tomatoes", quantityAvailable: 40, basePricePaise: 3000, minOrderRestaurant: 5, minOrderHousehold: 1, availableFrom: new Date().toISOString().slice(0, 10) };
    refused(await farmer.act("/farmer", "createListingAction", "f-u1", listing, false), /tick the box/);
    refused(await farmer.act("/farmer", "createListingAction", "f-u1", { ...listing, description: "Call 98480 12345" }, true), /phone numbers/);
    refused(await farmer.act("/farmer", "createListingAction", "f-u4", listing, true), /own farm/);
    const { listingId } = ok(await farmer.act("/farmer", "createListingAction", "f-u1", listing, true));
    await reviewer.page("/shop", { has: ["Vine tomatoes"] });
    ok(await farmer.act("/farmer", "updateListingAction", listingId, { quantityAvailable: 10, basePricePaise: 3500 }));
    ok(await farmer.act("/farmer", "archiveListingAction", listingId));
    await reviewer.page("/shop", { hasNot: ["Vine tomatoes"] });
});

await step("a reviewer reports a listing, blocks a farm and undoes it", async () => {
    refused(await reviewer.act("/shop", "reportListingAction", "l3", { reason: "" }), /Pick a reason/);
    ok(await reviewer.act("/shop", "reportListingAction", "l3", { reason: "wrong", details: "Not okra" }));
    await reviewer.page("/shop", { hasNot: ["Fresh Bendakaya (Okra)"] });
    ok(await reviewer.act("/shop", "blockFarmAction", "f-u4"));
    await reviewer.page("/shop", { has: ["Ankapur Red Onions"], hasNot: ["Organic Potatoes"] });
    await reviewer.page("/account", { has: ["Bodhan Organic Fields", "Unblock"] });
    ok(await reviewer.act("/account", "unblockFarmAction", "f-u4"));
    await reviewer.page("/shop", { has: ["Organic Potatoes"] });
    await db.query("delete from listing_report where reporter_id = 'c1'");
});

await step("a visitor can't change or break a sample account", async () => {
    assert.equal((await reviewer.auth("/change-password", { currentPassword: SAMPLE_PIN, newPassword: "1111" })).status, 403);
    assert.equal((await reviewer.auth("/update-user", { name: "Vandal" })).status, 403);
    refused(await reviewer.act("/account", "deleteMyAccountAction"), /shared/);
    refused(await reviewer.act("/shop/checkout", "addAddressAction", { label: "Me", line1: "1 Street", city: "Nizamabad", state: "Telangana", pincode: "503001" }), /sample addresses/);
    await reviewer.redirect("/admin", "/shop");
    await reviewer.redirect("/broker", "/shop");
});

// --- Real people ---

const buyer = phone();
const buyerEmail = `meera-${run}@example.com`;
await step("a new buyer signs up, keeps a recovery code and finds an honest empty shop", async () => {
    const noTerms = await buyer.auth("/sign-up/email", { name: "Meera", email: buyerEmail, password: "4821", termsVersion: undefined });
    assert.equal(noTerms.status, 400);
    await buyer.signUp({ name: "Meera Patil", email: buyerEmail, password: "4821", role: "customer" });
    await buyer.page("/welcome", { has: ["Save your recovery code"] });
    const { code } = ok(await buyer.act("/welcome", "createRecoveryCodeAction"));
    assert.match(code, /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    await buyer.redirect("/welcome", "/shop");
    await buyer.page("/shop", { hasNot: ["Ankapur Red Onions", "Sample account"] });

    const forgot = phone();
    refused(await forgot.act("/forgot-password", "resetPinWithCodeAction", { email: buyerEmail, code: "ABCD-EFGH-2345", pin: "5930" }), /don't match/);
    ok(await forgot.act("/forgot-password", "resetPinWithCodeAction", { email: buyerEmail, code, pin: "5930" }));
    await buyer.redirect("/shop", "/login?next=%2Fshop");
    assert.equal(await buyer.signIn(buyerEmail, "4821"), 401);
    assert.equal(await buyer.signIn(buyerEmail, "5930"), 200);
});

const grower = phone();
let realListing;
await step("a new farmer sets up a farm and lists a harvest that buyers see", async () => {
    await grower.signUp({ name: "Lakshmi", email: `lakshmi-${run}@example.com`, password: "7305", role: "farmer" });
    await grower.page("/farmer", { has: ["Set up your farm"] });
    const { farmId } = ok(await grower.act("/farmer", "createFarmAction", { name: `Lakshmi Farm ${run}`, district: "Nizamabad", state: "Telangana", certifiedOrganic: false }));
    realListing = ok(
        await grower.act("/farmer", "createListingAction", farmId, { productId: "p2", title: `Red onions ${run}`, quantityAvailable: 100, basePricePaise: 4000, availableFrom: new Date().toISOString().slice(0, 10) }, true)
    ).listingId;
    await buyer.page("/shop", { has: [`Red onions ${run}`] });
    await reviewer.page("/shop", { hasNot: [`Red onions ${run}`] });
});

const partner = phone();
const admin = phone();
let partnerId;
await step("a delivery partner waits for approval, and orders wait for a delivery partner", async () => {
    partnerId = (await partner.signUp({ name: "Ravi", email: `ravi-${run}@example.com`, password: "9142", role: "broker" })).id;
    await partner.redirect("/broker", "/delivery-application");
    await partner.page("/delivery-application", { has: ["We check each delivery partner first"] });
    assert.match((await partner.act("/broker", "advanceOrderAction", sampleOrder, "confirmed")).redirect, /delivery-application/);

    const staff = await admin.signUp({ name: "Owner", email: `owner-${run}@example.com`, password: "6042", role: "customer" });
    await admin.redirect("/admin", "/shop");
    await db.query(`update "user" set role = 'admin' where id = $1`, [staff.id]);
    await admin.redirect("/", "/admin");
    await admin.page("/admin", { has: ["Delivery partners waiting", "Ravi", "Reported listings"] });
    ok(await admin.act("/admin", "setPartnerApprovalAction", partnerId, true));
    await partner.page("/broker", { has: ["Nothing to deliver right now"], hasNot: ["Indur Spice Kitchen"] });
});

await step("a real order is delivered with the buyer's code, and the farmer is paid", async () => {
    refused(await buyer.act("/shop/checkout", "addAddressAction", { label: "Home", line1: "1", city: "Nizamabad", state: "Telangana", pincode: "503001" }), /house or street/);
    const { addressId, deliverable } = ok(await buyer.act("/shop/checkout", "addAddressAction", { label: "Home", line1: "3-4-56 Subhash Nagar", city: "Nizamabad", state: "Telangana", pincode: "503002" }));
    assert.equal(deliverable, true);
    await buyer.page("/shop/checkout");
    const slot = await row(`select id from delivery_slot where not sample and zone_id = 'z-nzb' and starts_at > now() + interval '30 hours' order by starts_at limit 1`);
    const order = { items: [{ listingId: realListing, quantity: 5 }], deliveryAddressId: addressId, deliverySlotId: slot.id };
    refused(await buyer.act("/shop/checkout", "placeOrderAction", { ...order, phone: "12345" }), /mobile number/);
    const { orderId } = ok(await buyer.act("/shop/checkout", "placeOrderAction", { ...order, phone: "98480 12345", notes: "Ring twice" }));

    const sample = phone();
    await sample.signIn("broker@example.com", SAMPLE_PIN);
    await sample.page("/broker", { hasNot: ["Subhash Nagar"] });
    refused(await sample.act("/broker", "advanceOrderAction", orderId, "confirmed"), /not found/);

    await partner.page("/broker", { has: ["Subhash Nagar", "Ring twice"] });
    for (const next of ["confirmed", "out_for_delivery"]) ok(await partner.act("/broker", "advanceOrderAction", orderId, next));
    const { delivery_code: code } = await row(`select delivery_code from "order" where id = $1`, orderId);
    ok(await partner.act("/broker", "advanceOrderAction", orderId, "delivered", code));
    await grower.page("/farmer", { has: ["To be paid", "₹200"] });
    const payout = await row("select id from payout where order_id = $1", orderId);
    ok(await partner.act("/broker", "markPayoutPaidAction", payout.id, "Paid in person"));
    await grower.page("/farmer", { has: ["Paid in person"] });
});

await step("a reported listing reaches staff, who take it down", async () => {
    ok(await buyer.act("/shop", "reportListingAction", realListing, { reason: "wrong", details: "Potatoes, not onions" }));
    await buyer.page("/shop", { hasNot: [`Red onions ${run}`] });
    await admin.page("/admin", { has: ["Potatoes, not onions"] });
    ok(await admin.act("/admin", "resolveReportsAction", realListing, "hide"));
    await grower.page("/farmer", { has: ["Taken down after a report"] });
});

await step("a message from the contact page reaches staff", async () => {
    const visitor = phone();
    const message = { name: "Asha", email: `asha-${run}@example.com`, topic: "privacy", message: `What do you hold about me? ${run}` };
    ok(await visitor.act("/contact", "sendSupportMessageAction", { ...message, website: "spam.example" }));
    await admin.page("/admin", { hasNot: [message.message] });
    ok(await visitor.act("/contact", "sendSupportMessageAction", message));
    await admin.page("/admin", { has: [message.message] });
});

await step("a buyer changes their PIN, then deletes their account for good", async () => {
    assert.equal((await buyer.auth("/change-password", { currentPassword: "0000", newPassword: "1468" })).status, 400);
    assert.equal((await buyer.auth("/change-password", { currentPassword: "5930", newPassword: "1468", revokeOtherSessions: true })).status, 200);
    await buyer.page("/account", { has: ["Delete my account", "Recovery code", buyerEmail] });
    ok(await buyer.act("/account", "deleteMyAccountAction"));
    assert.equal(await phone().signIn(buyerEmail, "1468"), 401);
    const left = await row(`select count(*)::int as n from "user" where email = $1`, buyerEmail);
    assert.equal(left.n, 0);
    const address = await row(`select line1 from address where line1 like '%Subhash Nagar%' limit 1`);
    assert.equal(address, undefined, "the street address should be gone from the kept order");
});

await step("signing out ends the session", async () => {
    await grower.signOut();
    await grower.redirect("/farmer", "/login?next=%2Ffarmer");
});

await db.end();
console.log(`\nAll ${checks} journeys passed.`);
