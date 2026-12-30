// Connexion / inscription avec Google : vérifie le jeton d'identité fourni par le navigateur
// (Google Identity Services), crée ou retrouve le compte en base, ouvre une session et renvoie
// le profil + l'utilisateur. Le compte local du navigateur est ensuite synchronisé avec cette
// même adresse e-mail vérifiée.
// L'identifiant client OAuth est NEXT_PUBLIC_GOOGLE_CLIENT_ID (créé dans Google Cloud Console).
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { createSession } from "@/lib/auth";
import { conflict } from "@/lib/errors";
import { handleError } from "@/lib/http";
import { GoogleTokenError, verifyGoogleIdToken, type GoogleJwks, type GoogleProfile } from "@/lib/google";

export const dynamic = "force-dynamic";

const CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const CACHE_MS = 60 * 60 * 1000; // les clés de Google changent rarement
const MIN_REFRESH_MS = 30 * 1000; // évite d'interroger Google à chaque jeton invalide

let cache: { at: number; jwks: GoogleJwks } | null = null;

async function fetchJwks(): Promise<GoogleJwks> {
  const res = await fetch(CERTS_URL, { cache: "no-store", signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error("jwks_http_" + res.status);
  const jwks = (await res.json()) as GoogleJwks;
  if (!jwks || !Array.isArray(jwks.keys) || !jwks.keys.length) throw new Error("jwks_invalid");
  cache = { at: Date.now(), jwks };
  return jwks;
}

async function getJwks(force = false): Promise<GoogleJwks> {
  const now = Date.now();
  if (cache && (now - cache.at < CACHE_MS || (force && now - cache.at < MIN_REFRESH_MS))) {
    return cache.jwks;
  }
  return fetchJwks();
}

const fail = (status: number, code: string, error: string) => Response.json({ ok: false, code, error }, { status });

const UNREACHABLE = "Impossible de vérifier le jeton Google pour le moment. Réessayez dans un instant.";

function tokenError(e: unknown) {
  if (e instanceof GoogleTokenError) {
    if (e.code === "email_not_verified") {
      return fail(403, e.code, "L’adresse e-mail de ce compte Google n’est pas vérifiée.");
    }
    if (e.code === "google_not_configured") {
      return fail(503, e.code, "La connexion avec Google n’est pas configurée sur ce site.");
    }
    return fail(401, "invalid_google_token", "Jeton Google invalide ou expiré. Réessayez.");
  }
  console.error("[api/auth/google]", e);
  return fail(500, "internal", "Erreur interne du serveur.");
}

export async function POST(req: Request) {
  const clientId = (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "").trim();
  if (!clientId) return fail(503, "google_not_configured", "La connexion avec Google n’est pas configurée sur ce site.");

  let credential = "";
  let extra: { role?: string; shopName?: string; city?: string } = {};
  try {
    const body = (await req.json()) as { credential?: unknown; role?: unknown; shopName?: unknown; city?: unknown };
    credential = typeof body?.credential === "string" ? body.credential.trim() : "";
    extra = {
      role: typeof body?.role === "string" ? body.role : undefined,
      shopName: typeof body?.shopName === "string" ? body.shopName : undefined,
      city: typeof body?.city === "string" ? body.city : undefined,
    };
  } catch {
    /* corps invalide */
  }
  if (!credential) return fail(400, "missing_credential", "Jeton Google manquant.");
  if (credential.length > 4096) return fail(400, "invalid_google_token", "Jeton Google invalide.");

  let jwks: GoogleJwks;
  try {
    jwks = await getJwks();
  } catch {
    return fail(502, "google_unreachable", UNREACHABLE);
  }

  let profile: GoogleProfile;
  try {
    profile = verifyGoogleIdToken(credential, clientId, jwks);
  } catch (e) {
    if (!(e instanceof GoogleTokenError) || e.code !== "unknown_key") return tokenError(e);
    // Clé de signature inconnue (rotation chez Google) : on recharge les clés une fois.
    let fresh: GoogleJwks;
    try {
      fresh = await getJwks(true);
    } catch {
      return fail(502, "google_unreachable", UNREACHABLE);
    }
    try {
      profile = verifyGoogleIdToken(credential, clientId, fresh);
    } catch (e2) {
      return tokenError(e2);
    }
  }

  let user: GoogleUser;
  try {
    user = await ensureGoogleUser(profile, extra);
    await createSession(user.id);
  } catch (e) {
    if ((e as { code?: string })?.code === "suspended") {
      return fail(403, "suspended", "Ce compte est suspendu.");
    }
    return handleError(e);
  }

  return Response.json({ ok: true, profile, user });
}

const ROLES = ["Acheteur", "Vendeur"];
type GoogleUser = { id: string; email: string; name: string; role: string; shopName: string | null; city: string };

/** Crée (ou retrouve) le compte en base à partir du profil Google déjà vérifié. */
async function ensureGoogleUser(profile: GoogleProfile, extra: { role?: string; shopName?: string; city?: string }): Promise<GoogleUser> {
  const email = String(profile.email || "").trim().toLowerCase();
  if (!email) throw new Error("google_email_missing");
  const displayName =
    String(profile.name || [profile.givenName, profile.familyName].filter(Boolean).join(" ") || email.split("@")[0])
      .trim()
      .slice(0, 120) || email.split("@")[0];

  const [existing] = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);
  if (existing) {
    if (existing.suspended) throw Object.assign(new Error("suspended"), { code: "suspended" });
    if (existing.googleSub !== profile.sub || (!existing.avatarUrl && profile.picture)) {
      await db
        .update(schema.users)
        .set({ googleSub: profile.sub, ...(existing.avatarUrl ? {} : { avatarUrl: profile.picture || null }) })
        .where(eq(schema.users.id, existing.id));
    }
    return { id: existing.id, email: existing.email, name: existing.name, role: existing.role, shopName: existing.shopName, city: existing.city };
  }

  const role = extra.role && ROLES.includes(extra.role) ? extra.role : "Acheteur";
  const city = (extra.city || "").trim().slice(0, 60) || "Ouagadougou";
  const shopName = role === "Vendeur" ? (extra.shopName || "").trim().slice(0, 80) || displayName.slice(0, 80) : null;
  if (shopName) {
    const [taken] = await db.select({ ownerId: schema.shops.ownerId }).from(schema.shops).where(eq(schema.shops.name, shopName)).limit(1);
    if (taken && taken.ownerId) throw conflict("Ce nom de boutique est déjà utilisé. Choisissez-en un autre.");
  }

  const [created] = await db
    .insert(schema.users)
    .values({
      email,
      name: displayName,
      passwordHash: "",
      authProvider: "google",
      googleSub: profile.sub,
      role,
      shopName,
      city,
      avatarUrl: profile.picture || null,
    })
    .returning({ id: schema.users.id, email: schema.users.email, name: schema.users.name, role: schema.users.role, shopName: schema.users.shopName, city: schema.users.city });

  if (shopName) {
    const [shop] = await db.select().from(schema.shops).where(eq(schema.shops.name, shopName)).limit(1);
    if (shop) {
      if (!shop.ownerId) await db.update(schema.shops).set({ ownerId: created.id }).where(eq(schema.shops.id, shop.id));
    } else {
      await db.insert(schema.shops).values({ name: shopName, ownerId: created.id, city });
    }
  }
  return created;
}
