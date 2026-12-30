import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handleError, json, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

// Indique seulement si un compte en ligne existe pour cette adresse e-mail
// (aucune donnée personnelle renvoyée). Sert à proposer la saisie du mot de passe
// sur un nouvel appareil au lieu d'envoyer la personne vers l'inscription.
export async function POST(req: Request) {
  try {
    const b = await readJson<{ email?: unknown }>(req);
    const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ exists: false });
    const [row] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email)).limit(1);
    return json({ exists: !!row });
  } catch (e) {
    return handleError(e);
  }
}
