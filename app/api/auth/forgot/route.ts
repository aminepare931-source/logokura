import { randomBytes } from "node:crypto";
import { and, desc, eq, gt, lt } from "drizzle-orm";
import { db, schema } from "@/db";
import { hashToken } from "@/lib/auth";
import { publicOrigin, sendGoogleAccountEmail, sendPasswordResetEmail } from "@/lib/auth-emails";
import { ApiError, badRequest, tooMany } from "@/lib/errors";
import { handleError, json, readJson } from "@/lib/http";
import { isMailConfigured, isValidEmail } from "@/lib/mail";

export const dynamic = "force-dynamic";

// Mot de passe oublié : envoie un lien à usage unique (30 min) par e-mail via Brevo.
// La réponse est toujours la même (« ok ») que l'adresse corresponde à un compte ou non,
// pour ne pas révéler quelles adresses sont inscrites.
const TOKEN_TTL_MIN = 30;
const COOLDOWN_MS = 60_000; // 1 demande par minute et par compte
const WINDOW_MS = 15 * 60_000;
const MAX_PER_ACCOUNT = 3; // 3 demandes maximum par compte sur 15 minutes
const IP_LIMIT = 15; // 15 demandes maximum par adresse IP sur 15 minutes

// Compteur par IP en mémoire de l'instance (complète le quota par compte stocké en base).
const ipHits = new Map<string, { n: number; reset: number }>();

function clientIp(req: Request): string {
  const h = req.headers;
  const fwd = (h.get("x-forwarded-for") || "").split(",")[0].trim();
  return fwd || (h.get("x-real-ip") || "").trim() || "inconnu";
}

function ipAllowed(ip: string): boolean {
  const now = Date.now();
  const cur = ipHits.get(ip);
  if (!cur || cur.reset <= now) {
    if (ipHits.size > 5000) ipHits.clear();
    ipHits.set(ip, { n: 1, reset: now + WINDOW_MS });
    return true;
  }
  cur.n += 1;
  return cur.n <= IP_LIMIT;
}

export async function POST(req: Request) {
  try {
    const b = await readJson<{ email?: unknown }>(req);
    const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
    if (!isValidEmail(email)) throw badRequest("Adresse e-mail invalide");

    if (!isMailConfigured()) {
      throw new ApiError(
        503,
        "mail_not_configured",
        "L'envoi d'e-mails n'est pas encore activé sur ce site. Réessayez plus tard."
      );
    }

    if (!ipAllowed(clientIp(req))) throw tooMany("Trop de demandes. Réessayez dans quelques minutes.");

    const [user] = await db
      .select({
        id: schema.users.id,
        email: schema.users.email,
        name: schema.users.name,
        passwordHash: schema.users.passwordHash,
        suspended: schema.users.suspended,
      })
      .from(schema.users)
      .where(eq(schema.users.email, email))
      .limit(1);

    // Réponse générique : identique si le compte n'existe pas, est suspendu ou a déjà demandé un lien.
    const generic = () => json({ ok: true });
    if (!user || user.suspended) return generic();

    const now = Date.now();
    // Nettoyage opportuniste : les jetons de plus de 24 h ne servent plus à rien.
    await db.delete(schema.passwordResets).where(lt(schema.passwordResets.createdAt, new Date(now - 86_400_000)));

    if (!user.passwordHash) {
      // Compte créé avec Google : aucun mot de passe à réinitialiser, on explique quoi faire.
      await sendGoogleAccountEmail({ to: user.email, name: user.name });
      return generic();
    }

    const recent = await db
      .select({ createdAt: schema.passwordResets.createdAt })
      .from(schema.passwordResets)
      .where(and(eq(schema.passwordResets.userId, user.id), gt(schema.passwordResets.createdAt, new Date(now - WINDOW_MS))))
      .orderBy(desc(schema.passwordResets.createdAt));
    if (recent.length >= MAX_PER_ACCOUNT) return generic();
    if (recent[0] && now - recent[0].createdAt.getTime() < COOLDOWN_MS) return generic();

    const token = randomBytes(32).toString("base64url");
    const tokenHash = hashToken(token);
    await db.insert(schema.passwordResets).values({
      userId: user.id,
      tokenHash,
      expiresAt: new Date(now + TOKEN_TTL_MIN * 60_000),
    });

    const url = `${publicOrigin(req)}/#v-reset~${token}`;
    const sent = await sendPasswordResetEmail({ to: user.email, name: user.name, url, minutes: TOKEN_TTL_MIN });
    if (!sent.ok) {
      // Le lien n'est pas parti : on retire le jeton pour ne pas laisser de lien orphelin.
      await db.delete(schema.passwordResets).where(eq(schema.passwordResets.tokenHash, tokenHash));
      console.error("[api/auth/forgot] envoi impossible :", sent.code);
      throw new ApiError(502, "mail_failed", "L'e-mail n'a pas pu être envoyé. Réessayez dans un instant.");
    }

    return generic();
  } catch (e) {
    return handleError(e);
  }
}
