-- Migration 0003 : rattachement des commandes à une boutique + livraison dans le paiement
-- shop_id reste nullable : les anciennes commandes sont rattachées à la volée via leurs articles.
-- À appliquer après 0000, 0001 et 0002 (idempotente).

ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "shop_id" uuid;

DO $$
BEGIN
  ALTER TABLE "orders"
    ADD CONSTRAINT "orders_shop_id_shops_id_fk"
    FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS "orders_shop_idx" ON "orders" ("shop_id");
