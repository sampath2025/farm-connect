CREATE TABLE "order_event" (
	"id" text PRIMARY KEY NOT NULL,
	"order_id" text NOT NULL,
	"status" "order_status" NOT NULL,
	"actor_id" text,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "order_event" ADD CONSTRAINT "order_event_order_id_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."order"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_event" ADD CONSTRAINT "order_event_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "order_event_order_idx" ON "order_event" USING btree ("order_id","at");--> statement-breakpoint
-- Backfill the timeline for orders placed before it existed, from the times already recorded.
INSERT INTO "order_event" ("id", "order_id", "status", "at") SELECT gen_random_uuid()::text, "id", 'pending', "created_at" FROM "order";--> statement-breakpoint
INSERT INTO "order_event" ("id", "order_id", "status", "at") SELECT gen_random_uuid()::text, "id", "status", "updated_at" FROM "order" WHERE "status" IN ('confirmed', 'cancelled');--> statement-breakpoint
INSERT INTO "order_event" ("id", "order_id", "status", "actor_id", "at") SELECT gen_random_uuid()::text, "order_id", 'out_for_delivery', "broker_id", "picked_up_at" FROM "delivery" WHERE "picked_up_at" IS NOT NULL;--> statement-breakpoint
INSERT INTO "order_event" ("id", "order_id", "status", "actor_id", "at") SELECT gen_random_uuid()::text, "order_id", 'delivered', "broker_id", "delivered_at" FROM "delivery" WHERE "delivered_at" IS NOT NULL;
