import { and, eq, gt, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { hashPassword, hashToken } from "@/lib/auth";
import { ApiError, badRequest, forbidden } from "@/lib/errors";
import { handleError, json, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

const INVALID_LINK = "Ce lien a expiré ou a déjà été utilisé. Demandez un nouveau lien.";

// Réinitialisation du mot de passe : jeton à usage unique reçu par e-mail (voir /api/auth/forgot).
// Modifie le mot de passe, invalide les autres liens et déconnecte le compte de tous ses appareils.
export async function POST(req: Request) {
  try {
    const b = await readJson<{ token?: unknown; password?: unknown }>(req);
    const token = typeof b.token === "string" ? b.token.trim() : "";
    const password = typeof b.password === "string" ? b.password : "";
    if (!token || token.length > 200) throw new ApiError(400, "invalid_token", INVALID_LINK);
    if (password.length < 8) throw badRequest("Le nouveau mot de passe doit contenir au moins 8 caractères");
    if (password.length > 200) throw badRequest("Mot de passe trop long");

    const tokenHash = hashToken(token);
    const now = new Date();
    const [row] = await db
      .select({
        resetId: schema.passwordResets.id,
        userId: schema.users.id,
        email: schema.users.email,
        passwordHash: schema.users.passwordHash,
        suspended: schema.users.suspended,
      })
      .from(schema.passwordResets)
      .innerJoin(schema.users, eq(schema.users.id, schema.passwordResets.userId))
      .where(
        and(
          eq(schema.passwordResets.tokenHash, tokenHash),
          isNull(schema.passwordResets.usedAt),
          gt(schema.passwordResets.expiresAt, now)
        )
      )
      .limit(1);

    if (!row) throw new ApiError(400, "invalid_token", INVALID_LINK);
    if (row.suspended) throw forbidden("Ce compte est suspendu");
    if (!row.passwordHash) {
      throw badRequest("Ce compte a été créé avec Google : connectez-vous avec le bouton « Continuer avec Google ».");
    }

    const newHash = await hashPassword(password);
    await db.transaction(async (tx) => {
      // Usage unique : le jeton n'est marqué utilisé que s'il l'est encore (deux requêtes simultanées = une seule passe).
      const used = await tx
        .update(schema.passwordResets)
        .set({ usedAt: now })
        .where(and(eq(schema.passwordResets.id, row.resetId), isNull(schema.passwordResets.usedAt)))
        .returning({ id: schema.passwordResets.id });
      if (!used.length) throw new ApiError(400, "invalid_token", INVALID_LINK);

      await tx.update(schema.users).set({ passwordHash: newHash }).where(eq(schema.users.id, row.userId));
      // Tous les autres liens de réinitialisation du compte deviennent inutilisables.
      await tx.delete(schema.passwordResets).where(eq(schema.passwordResets.userId, row.userId));
      // Par sécurité, le compte est déconnecté de tous ses appareils.
      await tx.delete(schema.sessions).where(eq(schema.sessions.userId, row.userId));
    });

    return json({ ok: true, email: row.email });
  } catch (e) {
    return handleError(e);
  }
}
