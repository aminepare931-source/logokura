-- Migration 0001 : schéma final (R2 + Google + Firebase)
-- Appliquer dans l'ordre : 0000_gifted_jack_power.sql puis ce fichier.

-- 1. users : colonnes Google / avatar
ALTER TABLE "users" ADD COLUMN "auth_provider" text NOT NULL DEFAULT 'email';
ALTER TABLE "users" ADD COLUMN "google_sub" text;
ALTER TABLE "users" ADD COLUMN "avatar_url" text;

-- 2. shops : bannière (URL R2)
ALTER TABLE "shops" ADD COLUMN "banner_url" text;

-- 3. products : clés R2 au lieu d'une URL unique
ALTER TABLE "products" ADD COLUMN "image_keys" jsonb NOT NULL DEFAULT '[]';
-- la colonne legacy image_url est conservée pour la migration des données existantes
-- (on la vide une fois les produits migrés)

-- 4. orders : paiement (CinetPay / Mobile Money)
ALTER TABLE "orders" ADD COLUMN "payment" jsonb NOT NULL DEFAULT '{"provider":"Cash","status":"pending"}';
