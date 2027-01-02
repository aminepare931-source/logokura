-- Messages : pieces jointes (photo / vocal) pour la messagerie en ligne.
ALTER TABLE "messages" ADD COLUMN IF NOT EXISTS "image_url" text;
ALTER TABLE "messages" ADD COLUMN IF NOT EXISTS "audio_url" text;
