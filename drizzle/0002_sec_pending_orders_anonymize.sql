ALTER TABLE "store_settings" ALTER COLUMN "order_expiration_minutes" SET DEFAULT 30;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "anonymized_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "orders_cpf_idx" ON "orders" USING btree ("customer_cpf");--> statement-breakpoint
-- SEC-09: stores still on the old default (60 min) move to the new default (30 min).
-- An owner who chose another value keeps it; the value stays editable in Admin > Configurações.
UPDATE "store_settings" SET "order_expiration_minutes" = 30 WHERE "order_expiration_minutes" = 60;
