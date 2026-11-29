ALTER TYPE "public"."payment_method" ADD VALUE 'credit';--> statement-breakpoint
ALTER TABLE "order" ADD COLUMN "payment_due_on" date;--> statement-breakpoint
ALTER TABLE "order" ADD COLUMN "paid_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "restaurant" ADD COLUMN "credit_limit_paise" integer DEFAULT 2500000 NOT NULL;--> statement-breakpoint
ALTER TABLE "restaurant" ADD CONSTRAINT "restaurant_credit_limit_non_negative" CHECK ("restaurant"."credit_limit_paise" >= 0);