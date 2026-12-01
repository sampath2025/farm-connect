ALTER TABLE "order" ADD COLUMN "delivery_code" text;--> statement-breakpoint
-- Orders already on their way get a code too, so every open order is handed over the same way.
UPDATE "order" SET "delivery_code" = lpad(floor(random() * 10000)::int::text, 4, '0') WHERE "status" IN ('pending', 'confirmed', 'out_for_delivery') AND "delivery_code" IS NULL;
