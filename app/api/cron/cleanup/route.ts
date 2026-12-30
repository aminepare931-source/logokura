import { and, isNotNull, lt } from "drizzle-orm";
import { db, schema } from "@/db";
import { isCronAuthorized, isCronConfigured } from "@/lib/cron";
import { ApiError } from "@/lib/errors";
import { handleError, json } from "@/lib/http";

export const dynamic = "force-dynamic";

// Purge quotidienne lancée par Vercel Cron (voir vercel.json : tous les jours à 03:00 UTC).
// Protégée par CRON_SECRET : sans la bonne clé, rien n'est supprimé.
//   - sessions expirées (plus de 30 jours ou fermées depuis longtemps)
//   - jetons de mot de passe oublié de plus de 24 h (le lien n'est valable que 30 minutes)
//   - notifications lues de plus de 90 jours (simple ménage)
const RESET_RETENTION_MS = 24 * 3_600_000;
const READ_NOTIFICATION_RETENTION_MS = 90 * 24 * 3_600_000;

export async function GET(req: Request) {
  const t0 = Date.now();
  try {
    if (!isCronConfigured()) {
      throw new ApiError(503, "cron_not_configured", "La purge planifiée n'est pas configurée (CRON_SECRET absent).");
    }
    if (!isCronAuthorized(req)) {
      throw new ApiError(401, "unauthorized", "En-tête Authorization absent ou clé de tâche planifiée incorrecte.");
    }

    const now = Date.now();
    const sessions = await db
      .delete(schema.sessions)
      .where(lt(schema.sessions.expiresAt, new Date(now)))
      .returning({ id: schema.sessions.id });
    const resets = await db
      .delete(schema.passwordResets)
      .where(lt(schema.passwordResets.createdAt, new Date(now - RESET_RETENTION_MS)))
      .returning({ id: schema.passwordResets.id });
    const notifications = await db
      .delete(schema.notifications)
      .where(
        and(
          isNotNull(schema.notifications.readAt),
          lt(schema.notifications.createdAt, new Date(now - READ_NOTIFICATION_RETENTION_MS))
        )
      )
      .returning({ id: schema.notifications.id });

    const deleted = { sessions: sessions.length, passwordResets: resets.length, notifications: notifications.length };
    console.log("[cron/cleanup] supprimés :", JSON.stringify(deleted));
    return json({ ok: true, deleted, ms: Date.now() - t0 });
  } catch (e) {
    return handleError(e);
  }
}
