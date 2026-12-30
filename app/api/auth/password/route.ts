import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { hashPassword, requireUser, verifyPassword } from "@/lib/auth";
import { badRequest, forbidden } from "@/lib/errors";
import { handleError, json, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

// Changement de mot de passe du compte en ligne (session requise + mot de passe actuel).
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const b = await readJson<{ current?: unknown; next?: unknown }>(req);
    const current = typeof b.current === "string" ? b.current : "";
    const next = typeof b.next === "string" ? b.next : "";
    if (next.length < 8) throw badRequest("Le nouveau mot de passe doit contenir au moins 8 caractères");
    if (next.length > 200) throw badRequest("Mot de passe trop long");

    const [row] = await db
      .select({ passwordHash: schema.users.passwordHash })
      .from(schema.users)
      .where(eq(schema.users.id, user.id))
      .limit(1);
    if (!row) throw forbidden();
    if (!row.passwordHash) throw badRequest("Ce compte se connecte avec Google : le mot de passe se gère dans votre compte Google");
    if (!(await verifyPassword(current, row.passwordHash))) throw forbidden("Mot de passe actuel incorrect");

    await db.update(schema.users).set({ passwordHash: await hashPassword(next) }).where(eq(schema.users.id, user.id));
    return json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
