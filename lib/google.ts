import { createPublicKey, verify } from "node:crypto";

// Vérification d'un jeton d'identité Google (Google Identity Services) côté serveur.
// Google signe le jeton en RS256 : on contrôle la signature avec les clés publiques publiées
// par Google (JWKS), puis l'émetteur, l'audience (notre identifiant client), l'expiration
// et le fait que l'adresse e-mail a bien été vérifiée par Google.

export type GoogleProfile = {
  sub: string;
  email: string;
  name: string;
  givenName: string;
  familyName: string;
  picture: string;
};

export type GoogleJwk = { kid?: string; kty?: string; n?: string; e?: string; alg?: string; use?: string };
export type GoogleJwks = { keys?: GoogleJwk[] };

export type GoogleTokenErrorCode =
  | "google_not_configured"
  | "invalid_google_token"
  | "unknown_key"
  | "email_not_verified";

export class GoogleTokenError extends Error {
  code: GoogleTokenErrorCode;
  constructor(code: GoogleTokenErrorCode, message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

const ISSUERS = ["https://accounts.google.com", "accounts.google.com"];
// Petite marge d'horloge acceptée entre Google et le serveur (secondes).
const CLOCK_SKEW_S = 30;
const B64URL = /^[A-Za-z0-9_-]+$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function decodeSegment(seg: string): Record<string, unknown> | null {
  if (!seg || !B64URL.test(seg)) return null;
  try {
    const obj = JSON.parse(Buffer.from(seg, "base64url").toString("utf8")) as unknown;
    return obj && typeof obj === "object" && !Array.isArray(obj) ? (obj as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const str = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");

/**
 * Vérifie un jeton d'identité Google et renvoie le profil associé.
 * Lève GoogleTokenError("unknown_key") si aucune clé publiée ne correspond au `kid` du jeton
 * (l'appelant peut alors recharger les clés de Google et réessayer une fois).
 */
export function verifyGoogleIdToken(
  credential: string,
  clientId: string,
  jwks: GoogleJwks,
  nowMs: number = Date.now()
): GoogleProfile {
  if (!clientId) throw new GoogleTokenError("google_not_configured");
  if (typeof credential !== "string" || credential.length === 0 || credential.length > 4096) {
    throw new GoogleTokenError("invalid_google_token");
  }
  const parts = credential.split(".");
  if (parts.length !== 3) throw new GoogleTokenError("invalid_google_token");
  const [headSeg, paySeg, sigSeg] = parts;
  const header = decodeSegment(headSeg);
  const payload = decodeSegment(paySeg);
  if (!header || !payload) throw new GoogleTokenError("invalid_google_token");
  if (header.alg !== "RS256") throw new GoogleTokenError("invalid_google_token");
  if (!sigSeg || !B64URL.test(sigSeg)) throw new GoogleTokenError("invalid_google_token");

  const kid = typeof header.kid === "string" ? header.kid : "";
  const keys = Array.isArray(jwks?.keys) ? jwks.keys : [];
  const candidates = keys.filter((k) => {
    if (!k || k.kty !== "RSA" || !k.n || !k.e) return false;
    if (k.use && k.use !== "sig") return false;
    if (k.alg && k.alg !== "RS256") return false;
    if (kid && k.kid !== kid) return false;
    return true;
  });
  if (!candidates.length) throw new GoogleTokenError("unknown_key");

  const signature = Buffer.from(sigSeg, "base64url");
  const signed = Buffer.from(headSeg + "." + paySeg, "utf8");
  let valid = false;
  for (const k of candidates) {
    if (!k.n || !k.e) continue;
    try {
      const key = createPublicKey({ key: { kty: "RSA", n: k.n, e: k.e }, format: "jwk" });
      if (verify("RSA-SHA256", signed, key, signature)) {
        valid = true;
        break;
      }
    } catch {
      /* clé illisible : on passe à la suivante */
    }
  }
  if (!valid) throw new GoogleTokenError("invalid_google_token");

  const iss = typeof payload.iss === "string" ? payload.iss : "";
  if (!ISSUERS.includes(iss)) throw new GoogleTokenError("invalid_google_token");

  const aud = payload.aud;
  const audOk = typeof aud === "string" ? aud === clientId : Array.isArray(aud) && aud.some((a) => a === clientId);
  if (!audOk) throw new GoogleTokenError("invalid_google_token");

  const exp = typeof payload.exp === "number" ? payload.exp : NaN;
  if (!Number.isFinite(exp) || exp * 1000 + CLOCK_SKEW_S * 1000 < nowMs) {
    throw new GoogleTokenError("invalid_google_token");
  }
  const iat = typeof payload.iat === "number" ? payload.iat : NaN;
  if (Number.isFinite(iat) && iat * 1000 - CLOCK_SKEW_S * 1000 > nowMs) {
    throw new GoogleTokenError("invalid_google_token");
  }

  const sub = typeof payload.sub === "string" ? payload.sub : "";
  if (!sub) throw new GoogleTokenError("invalid_google_token");

  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const verified = payload.email_verified === true || payload.email_verified === "true";
  if (!email || !verified || !EMAIL_RE.test(email)) throw new GoogleTokenError("email_not_verified");

  const givenName = str(payload.given_name, 60);
  const familyName = str(payload.family_name, 60);
  const name = str(payload.name, 120) || [givenName, familyName].filter(Boolean).join(" ");
  const picture = str(payload.picture, 500);
  return { sub, email, name, givenName, familyName, picture };
}
