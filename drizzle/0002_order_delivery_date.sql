ALTER TABLE "order" ADD COLUMN "delivery_date" date;--> statement-breakpoint
CREATE INDEX "order_delivery_date_idx" ON "order" USING btree ("delivery_date");