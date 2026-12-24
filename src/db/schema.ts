import { relations, sql } from "drizzle-orm";
import {
    boolean,
    check,
    date,
    index,
    integer,
    numeric,
    pgEnum,
    pgTable,
    primaryKey,
    text,
    timestamp,
    uniqueIndex,
} from "drizzle-orm/pg-core";

// All money is stored as whole paise (₹1 = 100 paise) to avoid floating point errors.

const id = () =>
    text("id")
        .primaryKey()
        .$defaultFn(() => crypto.randomUUID());

const timestamps = {
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
        .notNull()
        .defaultNow()
        .$onUpdate(() => new Date()),
};

// --- Enums ---

export const userRole = pgEnum("user_role", ["farmer", "restaurant", "customer", "broker", "admin"]);
export const productCategory = pgEnum("product_category", ["vegetable", "fruit", "herb", "grain", "other"]);
export const productUnit = pgEnum("product_unit", ["kg", "g", "bunch", "case", "dozen", "box", "piece", "bag"]);
export const listingStatus = pgEnum("listing_status", ["draft", "active", "sold_out", "expired"]);
export const buyerType = pgEnum("buyer_type", ["restaurant", "household"]);
export const orderStatus = pgEnum("order_status", [
    "pending",
    "confirmed",
    "out_for_delivery",
    "delivered",
    "cancelled",
]);
export const paymentMethod = pgEnum("payment_method", ["cash_on_delivery", "online", "credit"]);
export const paymentStatus = pgEnum("payment_status", ["unpaid", "paid", "refunded"]);
export const payoutStatus = pgEnum("payout_status", ["pending", "paid"]);
export const deliveryStatus = pgEnum("delivery_status", [
    "scheduled",
    "picked_up",
    "in_transit",
    "delivered",
    "failed",
]);

// --- People ---

// Column names follow Better Auth's default `user` table so auth can plug in directly.
export const users = pgTable("user", {
    id: id(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    role: userRole("role").notNull().default("customer"),
    /** +91 and 10 digits (see lib/phone.ts), saved at checkout and used to find a forgotten account. */
    phone: text("phone"),
    /** Which version of the terms this person agreed to, and when. Nobody can list produce without it. */
    termsVersion: text("terms_version"),
    termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }),
    /** Delivery partners sign up themselves, and see orders only once FarmConnect has approved them. */
    partnerApprovedAt: timestamp("partner_approved_at", { withTimezone: true }),
    ...timestamps,
}, (t) => [index("user_phone_idx").on(t.phone)]);

// --- Auth (Better Auth's session, account and verification tables) ---

export const sessions = pgTable(
    "session",
    {
        id: id(),
        userId: text("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        token: text("token").notNull().unique(),
        expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
        ipAddress: text("ip_address"),
        userAgent: text("user_agent"),
        ...timestamps,
    },
    (t) => [index("session_user_idx").on(t.userId)]
);

export const accounts = pgTable(
    "account",
    {
        id: id(),
        userId: text("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        accountId: text("account_id").notNull(),
        providerId: text("provider_id").notNull(),
        accessToken: text("access_token"),
        refreshToken: text("refresh_token"),
        idToken: text("id_token"),
        accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
        refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
        scope: text("scope"),
        // Password hash for email sign-in (scrypt), never the password itself.
        password: text("password"),
        ...timestamps,
    },
    (t) => [index("account_user_idx").on(t.userId)]
);

export const verifications = pgTable(
    "verification",
    {
        id: id(),
        identifier: text("identifier").notNull(),
        value: text("value").notNull(),
        expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
        ...timestamps,
    },
    (t) => [index("verification_identifier_idx").on(t.identifier)]
);

/**
 * Wrong PIN tries per email. A 4-digit PIN has only 10,000 values, so five wrong tries lock that
 * email's sign-in for 15 minutes. Kept by email, not user, so unknown emails behave the same.
 */
export const signInLockouts = pgTable("sign_in_lockout", {
    email: text("email").primaryKey(),
    failures: integer("failures").notNull().default(0),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * How many recovery emails a phone number has asked for in the current hour. Typing someone's
 * number into "Forgot PIN or email?" can't flood their inbox, and the count is per number, so it
 * says nothing about whether the number has an account.
 */
export const recoveryRequests = pgTable("recovery_request", {
    phone: text("phone").primaryKey(),
    count: integer("count").notNull().default(0),
    windowStartedAt: timestamp("window_started_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * One recovery code per account, for choosing a new PIN without waiting for an email. Only the hash
 * is kept; the code itself is shown once, when it is made.
 */
export const recoveryCodes = pgTable("recovery_code", {
    userId: text("user_id")
        .primaryKey()
        .references(() => users.id, { onDelete: "cascade" }),
    codeHash: text("code_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const deliveryZones = pgTable("delivery_zone", {
    id: id(),
    name: text("name").notNull(),
    city: text("city").notNull(),
    pincodes: text("pincodes").array().notNull().default(sql`'{}'::text[]`),
    // Fee charged on household orders; restaurant orders are delivered on the broker's bulk route.
    deliveryFeePaise: integer("delivery_fee_paise").notNull().default(0),
    freeDeliveryAbovePaise: integer("free_delivery_above_paise"),
    ...timestamps,
});

export const addresses = pgTable(
    "address",
    {
        id: id(),
        userId: text("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        label: text("label").notNull().default("Home"),
        line1: text("line1").notNull(),
        line2: text("line2"),
        city: text("city").notNull(),
        state: text("state").notNull(),
        pincode: text("pincode").notNull(),
        latitude: numeric("latitude", { precision: 9, scale: 6 }),
        longitude: numeric("longitude", { precision: 9, scale: 6 }),
        zoneId: text("zone_id").references(() => deliveryZones.id),
        ...timestamps,
    },
    (t) => [index("address_user_idx").on(t.userId)]
);

export const farms = pgTable(
    "farm",
    {
        id: id(),
        ownerId: text("owner_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        name: text("name").notNull(),
        description: text("description"),
        district: text("district").notNull(),
        state: text("state").notNull(),
        certifiedOrganic: boolean("certified_organic").notNull().default(false),
        addressId: text("address_id").references(() => addresses.id),
        ...timestamps,
    },
    (t) => [index("farm_owner_idx").on(t.ownerId)]
);

export const restaurants = pgTable(
    "restaurant",
    {
        id: id(),
        ownerId: text("owner_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        name: text("name").notNull(),
        cuisine: text("cuisine"),
        addressId: text("address_id").references(() => addresses.id),
        /** How much a restaurant can owe on pay-later orders at once. New restaurants start at ₹25,000. */
        creditLimitPaise: integer("credit_limit_paise").notNull().default(2_500_000),
        ...timestamps,
    },
    (t) => [index("restaurant_owner_idx").on(t.ownerId), check("restaurant_credit_limit_non_negative", sql`${t.creditLimitPaise} >= 0`)]
);

// --- Catalogue ---

export const products = pgTable("product", {
    id: id(),
    name: text("name").notNull(),
    category: productCategory("category").notNull(),
    unit: productUnit("unit").notNull(),
    seasonality: text("seasonality").array().notNull().default(sql`'{}'::text[]`),
    imageUrl: text("image_url"),
    ...timestamps,
});

export const listings = pgTable(
    "listing",
    {
        id: id(),
        farmId: text("farm_id")
            .notNull()
            .references(() => farms.id, { onDelete: "cascade" }),
        productId: text("product_id")
            .notNull()
            .references(() => products.id),
        title: text("title").notNull(),
        description: text("description"),
        quantityAvailable: integer("quantity_available").notNull(),
        // Smallest quantity a buyer can order: bulk for restaurants, 1 for households.
        minOrderRestaurant: integer("min_order_restaurant").notNull().default(1),
        minOrderHousehold: integer("min_order_household").notNull().default(1),
        basePricePaise: integer("base_price_paise").notNull(),
        // Weight of one bag for products sold by the bag (rice), so buyers can compare the price per kg.
        packSizeKg: integer("pack_size_kg"),
        availableFrom: date("available_from", { mode: "string" }).notNull(),
        status: listingStatus("status").notNull().default("active"),
        /** Set when a report took the listing down. Buyers can't see or order it; the farmer sees why. */
        hiddenAt: timestamp("hidden_at", { withTimezone: true }),
        ...timestamps,
    },
    (t) => [
        index("listing_farm_idx").on(t.farmId),
        index("listing_status_idx").on(t.status),
        check("listing_quantity_non_negative", sql`${t.quantityAvailable} >= 0`),
        check("listing_price_positive", sql`${t.basePricePaise} > 0`),
        check("listing_pack_size_positive", sql`${t.packSizeKg} IS NULL OR ${t.packSizeKg} > 0`),
    ]
);

// --- Orders and delivery ---

export const deliverySlots = pgTable(
    "delivery_slot",
    {
        id: id(),
        zoneId: text("zone_id")
            .notNull()
            .references(() => deliveryZones.id, { onDelete: "cascade" }),
        startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
        endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
        capacity: integer("capacity").notNull(),
        booked: integer("booked").notNull().default(0),
        /** Slots for the shared sample accounts, kept apart so a visitor's test order never fills a real slot. */
        sample: boolean("sample").notNull().default(false),
        ...timestamps,
    },
    (t) => [
        index("delivery_slot_zone_idx").on(t.zoneId, t.startsAt),
        check("delivery_slot_capacity", sql`${t.booked} <= ${t.capacity}`),
    ]
);

export const orders = pgTable(
    "order",
    {
        id: id(),
        buyerId: text("buyer_id")
            .notNull()
            .references(() => users.id),
        buyerType: buyerType("buyer_type").notNull(),
        restaurantId: text("restaurant_id").references(() => restaurants.id),
        deliveryAddressId: text("delivery_address_id")
            .notNull()
            .references(() => addresses.id),
        deliverySlotId: text("delivery_slot_id").references(() => deliverySlots.id),
        // The day the order arrives: the next-morning route for restaurants, the slot's day for households.
        deliveryDate: date("delivery_date", { mode: "string" }),
        status: orderStatus("status").notNull().default("pending"),
        subtotalPaise: integer("subtotal_paise").notNull(),
        marginPaise: integer("margin_paise").notNull(),
        deliveryFeePaise: integer("delivery_fee_paise").notNull().default(0),
        smallCartFeePaise: integer("small_cart_fee_paise").notNull().default(0),
        totalPaise: integer("total_paise").notNull(),
        paymentMethod: paymentMethod("payment_method").notNull().default("cash_on_delivery"),
        paymentStatus: paymentStatus("payment_status").notNull().default("unpaid"),
        /** For pay-later orders, the day the restaurant's payment is due. */
        paymentDueOn: date("payment_due_on", { mode: "string" }),
        paidAt: timestamp("paid_at", { withTimezone: true }),
        notes: text("notes"),
        /** Four digits the buyer reads out at the door. The delivery partner enters it to mark the order delivered. */
        deliveryCode: text("delivery_code"),
        /** Delivery codes tried since codeTriesSince, so four digits can't be guessed by trying them all. */
        codeTries: integer("code_tries").notNull().default(0),
        codeTriesSince: timestamp("code_tries_since", { withTimezone: true }),
        ...timestamps,
    },
    (t) => [
        index("order_buyer_idx").on(t.buyerId),
        index("order_status_idx").on(t.status),
        index("order_delivery_date_idx").on(t.deliveryDate),
    ]
);

export const orderItems = pgTable(
    "order_item",
    {
        id: id(),
        orderId: text("order_id")
            .notNull()
            .references(() => orders.id, { onDelete: "cascade" }),
        listingId: text("listing_id")
            .notNull()
            .references(() => listings.id),
        quantity: integer("quantity").notNull(),
        basePricePaise: integer("base_price_paise").notNull(),
        unitPricePaise: integer("unit_price_paise").notNull(),
    },
    (t) => [index("order_item_order_idx").on(t.orderId), check("order_item_quantity_positive", sql`${t.quantity} > 0`)]
);

export const deliveries = pgTable(
    "delivery",
    {
        id: id(),
        orderId: text("order_id")
            .notNull()
            .references(() => orders.id, { onDelete: "cascade" }),
        brokerId: text("broker_id").references(() => users.id),
        status: deliveryStatus("status").notNull().default("scheduled"),
        pickedUpAt: timestamp("picked_up_at", { withTimezone: true }),
        deliveredAt: timestamp("delivered_at", { withTimezone: true }),
        ...timestamps,
    },
    (t) => [uniqueIndex("delivery_order_idx").on(t.orderId), index("delivery_broker_idx").on(t.brokerId)]
);

// --- Order timeline ---

// One row each time an order changes status, so the buyer can see when each step happened.
export const orderEvents = pgTable(
    "order_event",
    {
        id: id(),
        orderId: text("order_id")
            .notNull()
            .references(() => orders.id, { onDelete: "cascade" }),
        status: orderStatus("status").notNull(),
        /** Who made the change: the delivery partner, or the buyer for their own cancel. Empty for system steps. */
        actorId: text("actor_id").references(() => users.id),
        at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [index("order_event_order_idx").on(t.orderId, t.at)]
);

// --- Farmer payouts ---

// One payout per farm per delivered order: the farmer's base price for their lines, paid the day after delivery.
export const payouts = pgTable(
    "payout",
    {
        id: id(),
        farmId: text("farm_id")
            .notNull()
            .references(() => farms.id),
        orderId: text("order_id")
            .notNull()
            .references(() => orders.id),
        amountPaise: integer("amount_paise").notNull(),
        dueOn: date("due_on", { mode: "string" }).notNull(),
        status: payoutStatus("status").notNull().default("pending"),
        paidAt: timestamp("paid_at", { withTimezone: true }),
        // Bank or UPI transfer reference entered by whoever paid it.
        reference: text("reference"),
        ...timestamps,
    },
    (t) => [
        uniqueIndex("payout_farm_order_idx").on(t.farmId, t.orderId),
        index("payout_status_due_idx").on(t.status, t.dueOn),
        check("payout_amount_positive", sql`${t.amountPaise} > 0`),
    ]
);

// --- Reports, blocks and messages ---

export const reportStatus = pgEnum("report_status", ["open", "hidden", "dismissed"]);

/** Someone told us a listing breaks the rules. One report per person per listing. */
export const listingReports = pgTable(
    "listing_report",
    {
        id: id(),
        listingId: text("listing_id")
            .notNull()
            .references(() => listings.id, { onDelete: "cascade" }),
        reporterId: text("reporter_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        reason: text("reason").notNull(),
        details: text("details"),
        status: reportStatus("status").notNull().default("open"),
        createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
        resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    },
    (t) => [uniqueIndex("listing_report_once_idx").on(t.listingId, t.reporterId), index("listing_report_status_idx").on(t.status, t.createdAt)]
);

/** Farms a buyer has blocked. Their listings disappear from that buyer's shop. */
export const farmBlocks = pgTable(
    "farm_block",
    {
        userId: text("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        farmId: text("farm_id")
            .notNull()
            .references(() => farms.id, { onDelete: "cascade" }),
        createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    },
    (t) => [primaryKey({ columns: [t.userId, t.farmId] })]
);

/** Messages from the contact page. */
export const supportMessages = pgTable(
    "support_message",
    {
        id: id(),
        name: text("name").notNull(),
        email: text("email").notNull(),
        topic: text("topic").notNull(),
        message: text("message").notNull(),
        userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
        createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
        handledAt: timestamp("handled_at", { withTimezone: true }),
    },
    (t) => [index("support_message_created_idx").on(t.createdAt)]
);

/** Small facts the app keeps about itself, such as the last day the sample accounts were tidied. */
export const appState = pgTable("app_state", {
    key: text("key").primaryKey(),
    value: text("value").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// --- Relations ---

export const usersRelations = relations(users, ({ many }) => ({
    sessions: many(sessions),
    accounts: many(accounts),
    addresses: many(addresses),
    farms: many(farms),
    restaurants: many(restaurants),
    orders: many(orders),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
    user: one(users, { fields: [sessions.userId], references: [users.id] }),
}));

export const accountsRelations = relations(accounts, ({ one }) => ({
    user: one(users, { fields: [accounts.userId], references: [users.id] }),
}));

export const addressesRelations = relations(addresses, ({ one }) => ({
    user: one(users, { fields: [addresses.userId], references: [users.id] }),
    zone: one(deliveryZones, { fields: [addresses.zoneId], references: [deliveryZones.id] }),
}));

export const farmsRelations = relations(farms, ({ one, many }) => ({
    owner: one(users, { fields: [farms.ownerId], references: [users.id] }),
    address: one(addresses, { fields: [farms.addressId], references: [addresses.id] }),
    listings: many(listings),
    payouts: many(payouts),
}));

export const payoutsRelations = relations(payouts, ({ one }) => ({
    farm: one(farms, { fields: [payouts.farmId], references: [farms.id] }),
    order: one(orders, { fields: [payouts.orderId], references: [orders.id] }),
}));

export const restaurantsRelations = relations(restaurants, ({ one }) => ({
    owner: one(users, { fields: [restaurants.ownerId], references: [users.id] }),
    address: one(addresses, { fields: [restaurants.addressId], references: [addresses.id] }),
}));

export const listingsRelations = relations(listings, ({ one }) => ({
    farm: one(farms, { fields: [listings.farmId], references: [farms.id] }),
    product: one(products, { fields: [listings.productId], references: [products.id] }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
    buyer: one(users, { fields: [orders.buyerId], references: [users.id] }),
    restaurant: one(restaurants, { fields: [orders.restaurantId], references: [restaurants.id] }),
    deliveryAddress: one(addresses, { fields: [orders.deliveryAddressId], references: [addresses.id] }),
    deliverySlot: one(deliverySlots, { fields: [orders.deliverySlotId], references: [deliverySlots.id] }),
    items: many(orderItems),
    delivery: one(deliveries, { fields: [orders.id], references: [deliveries.orderId] }),
    events: many(orderEvents),
}));

export const orderEventsRelations = relations(orderEvents, ({ one }) => ({
    order: one(orders, { fields: [orderEvents.orderId], references: [orders.id] }),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
    order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
    listing: one(listings, { fields: [orderItems.listingId], references: [listings.id] }),
}));

export const deliveriesRelations = relations(deliveries, ({ one }) => ({
    order: one(orders, { fields: [deliveries.orderId], references: [orders.id] }),
    broker: one(users, { fields: [deliveries.brokerId], references: [users.id] }),
}));
