ALTER TYPE "public"."product_unit" ADD VALUE 'bag';--> statement-breakpoint
ALTER TABLE "listing" ADD COLUMN "pack_size_kg" integer;--> statement-breakpoint
ALTER TABLE "listing" ADD CONSTRAINT "listing_pack_size_positive" CHECK ("listing"."pack_size_kg" IS NULL OR "listing"."pack_size_kg" > 0);