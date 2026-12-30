/**
 * Envoi d'e-mails transactionnels avec Brevo (API HTTP v3, sans SDK).
 *
 * Variables d'environnement (Vercel > Settings > Environment Variables) :
 *   BREVO_API_KEY       clé API Brevo (secret, commence par xkeysib-)
 *   BREVO_SENDER_EMAIL  adresse expéditrice validée dans Brevo
 *   BREVO_SENDER_NAME   nom affiché de l'expéditeur (facultatif, « Lôgôkura » par défaut)
 *
 * Sans clé ou sans expéditeur, isMailConfigured() est faux et sendMail() refuse proprement :
 * le site continue de fonctionner, seuls les e-mails ne partent pas.
 * La clé n'est jamais journalisée ni renvoyée au navigateur.
 */

const BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email";
const DEFAULT_SENDER_NAME = "Lôgôkura";
const TIMEOUT_MS = 10_000;

export type MailErrorCode =
  | "mail_not_configured"
  | "invalid_recipient"
  | "brevo_unauthorized"
  | "brevo_sender"
  | "brevo_rate_limit"
  | "brevo_error"
  | "network";

export type MailInput = { to: string; toName?: string; subject: string; html: string; text?: string };
export type MailResult = { ok: true; id: string | null } | { ok: false; code: MailErrorCode; error: string };

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;

function env(name: string): string {
  return (process.env[name] || "").trim();
}

/** Vrai si la clé API Brevo et l'adresse expéditrice sont toutes les deux présentes. */
export function isMailConfigured(): boolean {
  return Boolean(env("BREVO_API_KEY") && env("BREVO_SENDER_EMAIL"));
}

/** Adresse du destinataire considérée valide (même règle que les autres routes d'authentification). */
export function isValidEmail(value: string): boolean {
  return EMAIL_RE.test(value);
}

function failure(code: MailErrorCode, error: string): MailResult {
  return { ok: false, code, error };
}

/**
 * Envoie un e-mail via Brevo. Ne lève jamais d'exception : renvoie { ok, code, error }.
 * En cas d'échec, seuls le code HTTP et le code d'erreur Brevo sont journalisés (jamais la clé).
 */
export async function sendMail(input: MailInput): Promise<MailResult> {
  const apiKey = env("BREVO_API_KEY");
  const senderEmail = env("BREVO_SENDER_EMAIL");
  const senderName = env("BREVO_SENDER_NAME") || DEFAULT_SENDER_NAME;
  if (!apiKey || !senderEmail) {
    return failure("mail_not_configured", "L'envoi d'e-mails n'est pas configuré.");
  }
  const to = String(input.to || "").trim().toLowerCase();
  if (!isValidEmail(to)) return failure("invalid_recipient", "Adresse e-mail du destinataire invalide.");

  // BREVO_API_URL : réservé aux tests locaux (serveur Brevo simulé). Jamais nécessaire en production.
  const endpoint = env("BREVO_API_URL") || BREVO_ENDPOINT;
  const body = {
    sender: { name: senderName, email: senderEmail },
    to: [{ email: to, ...(input.toName ? { name: input.toName } : {}) }],
    subject: input.subject,
    htmlContent: input.html,
    ...(input.text ? { textContent: input.text } : {}),
  };

  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "api-key": apiKey,
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    const name = (e as { name?: string })?.name || "";
    console.error("[mail] Brevo injoignable :", name === "TimeoutError" || name === "AbortError" ? "timeout" : "réseau");
    return failure("network", "Impossible de joindre le service d'e-mails. Réessayez dans un instant.");
  }

  let payload: { messageId?: unknown; code?: unknown; message?: unknown } = {};
  try {
    payload = (await res.json()) as typeof payload;
  } catch {
    /* réponse non JSON */
  }

  if (res.ok) {
    const id = typeof payload.messageId === "string" ? payload.messageId : null;
    return { ok: true, id };
  }

  const brevoCode = typeof payload.code === "string" ? payload.code : "";
  console.error("[mail] Brevo a refusé l'envoi : HTTP", res.status, brevoCode || "(sans code)");

  if (res.status === 401 || res.status === 403) {
    return failure("brevo_unauthorized", "La clé API Brevo a été refusée. Vérifiez BREVO_API_KEY.");
  }
  if (res.status === 429) {
    return failure("brevo_rate_limit", "La limite d'envoi d'e-mails est atteinte. Réessayez plus tard.");
  }
  if (res.status === 400) {
    const msg = typeof payload.message === "string" ? payload.message : "";
    if (/sender|from/i.test(msg)) {
      return failure("brevo_sender", "L'adresse expéditrice n'est pas validée dans Brevo. Vérifiez BREVO_SENDER_EMAIL.");
    }
    return failure("brevo_error", "Brevo a refusé la demande d'envoi (HTTP 400).");
  }
  return failure("brevo_error", "Brevo est momentanément indisponible. Réessayez dans un instant.");
}
