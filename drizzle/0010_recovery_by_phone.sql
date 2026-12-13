CREATE TABLE "recovery_request" (
	"phone" text PRIMARY KEY NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"window_started_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "user_phone_idx" ON "user" USING btree ("phone");