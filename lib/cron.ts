import { timingSafeEqual } from "node:crypto";

/**
 * Protection des tâches planifiées (Vercel Cron).
 *
 * Variable d'environnement : CRON_SECRET (chaîne aléatoire longue, secrète).
 * Quand elle est définie dans Vercel, Vercel Cron envoie automatiquement
 * l'en-tête « Authorization: Bearer <CRON_SECRET> » à chaque appel.
 * Sans CRON_SECRET, les routes planifiées refusent de s'exécuter (503 cron_not_configured).
 */
export function isCronConfigured(): boolean {
  return Boolean((process.env.CRON_SECRET || "").trim());
}

/** Vrai si l'en-tête Authorization contient exactement « Bearer <CRON_SECRET> ». */
export function isCronAuthorized(req: Request): boolean {
  const secret = (process.env.CRON_SECRET || "").trim();
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const got = Buffer.from((req.headers.get("authorization") || "").trim());
  return got.length === expected.length && timingSafeEqual(got, expected);
}
