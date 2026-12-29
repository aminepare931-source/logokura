// Connexion / inscription avec Google : vérifie le jeton d'identité fourni par le navigateur
// (Google Identity Services) et renvoie le profil (e-mail vérifié, nom…). Aucune base de données :
// le compte local est créé ou retrouvé côté navigateur avec cette adresse e-mail vérifiée.
// L'identifiant client OAuth est NEXT_PUBLIC_GOOGLE_CLIENT_ID (créé dans Google Cloud Console).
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
  try {
    const body = (await req.json()) as { credential?: unknown };
    credential = typeof body?.credential === "string" ? body.credential.trim() : "";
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

  return Response.json({ ok: true, profile });
}
