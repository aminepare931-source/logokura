/**
 * Modèles d'e-mails liés au compte (réinitialisation du mot de passe, compte Google).
 * Le transport est dans lib/mail.ts (Brevo). Aucun secret ici.
 */
import { sendMail, type MailResult } from "./mail";

const BRAND = "Lôgôkura";
const INK = "#1b2333";
const MUTED = "#5b6478";
const NAVY = "#052773";
const ROYAL = "#1257fa";
const ORANGE = "#fd6f00";

function escapeHtml(value: string): string {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Adresse publique du site pour construire les liens des e-mails.
 * NEXT_PUBLIC_SITE_URL si elle est définie (production), sinon l'origine de la requête (développement).
 */
export function publicOrigin(req: Request): string {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL || "").trim().replace(/\/+$/, "");
  if (/^https?:\/\/[^/\s]+$/i.test(configured)) return configured;
  try {
    return new URL(req.url).origin;
  } catch {
    return "http://localhost:3000";
  }
}

function layout(opts: { preheader: string; title: string; bodyHtml: string; footerNote: string }): string {
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(opts.title)}</title>
</head>
<body style="margin:0;padding:0;background:#f3f6fc;color:${INK};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(opts.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f3f6fc;padding:24px 12px;">
  <tr>
    <td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #dfe5f2;">
        <tr>
          <td style="background:${NAVY};padding:22px 28px;">
            <span style="font-size:22px;font-weight:800;letter-spacing:-0.02em;color:#ffffff;">${BRAND}</span>
            <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${ORANGE};margin-left:8px;vertical-align:middle;"></span>
            <div style="font-size:12px;color:#c9d4f5;margin-top:4px;letter-spacing:0.04em;text-transform:uppercase;">Le marché en ligne</div>
          </td>
        </tr>
        <tr>
          <td style="padding:30px 28px 8px 28px;">
            <h1 style="margin:0 0 14px 0;font-size:22px;line-height:1.25;font-weight:800;color:${INK};">${escapeHtml(opts.title)}</h1>
            ${opts.bodyHtml}
          </td>
        </tr>
        <tr>
          <td style="padding:18px 28px 26px 28px;">
            <div style="border-top:1px solid #e6ebf5;padding-top:16px;font-size:12px;line-height:1.55;color:${MUTED};">
              ${opts.footerNote}
            </div>
          </td>
        </tr>
      </table>
      <div style="max-width:560px;margin:14px auto 0;font-size:11px;line-height:1.5;color:#7b8499;text-align:center;">
        ${BRAND} — vous recevez cet e-mail parce qu'une action a été demandée pour ce compte.
      </div>
    </td>
  </tr>
</table>
</body>
</html>`;
}

const P = (html: string) => `<p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:${INK};">${html}</p>`;
const SMALL = (html: string) => `<p style="margin:0 0 12px 0;font-size:13px;line-height:1.55;color:${MUTED};">${html}</p>`;

export function buildPasswordResetEmail(opts: { name: string; url: string; minutes: number; email: string }): {
  subject: string;
  html: string;
  text: string;
} {
  const name = (opts.name || "").trim();
  const hello = name ? `Bonjour ${name},` : "Bonjour,";
  const minutes = Math.max(1, Math.round(opts.minutes));
  const safeUrl = escapeHtml(opts.url);
  const subject = `Réinitialiser votre mot de passe ${BRAND}`;

  const bodyHtml =
    P(escapeHtml(hello)) +
    P(`Vous avez demandé à réinitialiser le mot de passe de votre compte ${BRAND}. Cliquez sur le bouton ci-dessous pour en choisir un nouveau.`) +
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 18px 0;"><tr><td style="border-radius:10px;background:${ROYAL};">` +
    `<a href="${safeUrl}" target="_blank" rel="noopener" style="display:inline-block;padding:14px 26px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;">Choisir un nouveau mot de passe</a>` +
    `</td></tr></table>` +
    SMALL(`Le bouton ne fonctionne pas ? Copiez ce lien dans votre navigateur :<br><a href="${safeUrl}" target="_blank" rel="noopener" style="color:${ROYAL};word-break:break-all;">${safeUrl}</a>`) +
    SMALL(`Ce lien est valable ${minutes} minutes et ne peut servir qu'une seule fois.`) +
    `<div style="margin-top:16px;padding:12px 14px;border-radius:10px;background:#fff4ec;border-left:4px solid ${ORANGE};font-size:13px;line-height:1.55;color:${INK};">` +
    `Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : votre mot de passe reste inchangé et personne d'autre ne peut ouvrir ce lien.` +
    `</div>`;

  const html = layout({
    preheader: `Choisissez un nouveau mot de passe ${BRAND}. Lien valable ${minutes} minutes.`,
    title: "Réinitialiser votre mot de passe",
    bodyHtml,
    footerNote: `Cet e-mail a été envoyé à <b>${escapeHtml(opts.email)}</b>. Pour votre sécurité, ne transférez pas le lien qu'il contient : il permet de modifier votre mot de passe.`,
  });

  const text = [
    hello,
    "",
    `Vous avez demandé à réinitialiser le mot de passe de votre compte ${BRAND}.`,
    "Ouvrez ce lien pour choisir un nouveau mot de passe :",
    opts.url,
    "",
    `Ce lien est valable ${minutes} minutes et ne peut servir qu'une seule fois.`,
    "Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : votre mot de passe reste inchangé.",
    "",
    `${BRAND} — Le marché en ligne`,
  ].join("\n");

  return { subject, html, text };
}

export async function sendPasswordResetEmail(opts: {
  to: string;
  name: string;
  url: string;
  minutes: number;
}): Promise<MailResult> {
  const mail = buildPasswordResetEmail({ name: opts.name, url: opts.url, minutes: opts.minutes, email: opts.to });
  return sendMail({ to: opts.to, toName: opts.name || undefined, subject: mail.subject, html: mail.html, text: mail.text });
}

export function buildGoogleAccountEmail(opts: { name: string; email: string }): { subject: string; html: string; text: string } {
  const name = (opts.name || "").trim();
  const hello = name ? `Bonjour ${name},` : "Bonjour,";
  const subject = `Votre compte ${BRAND} utilise Google`;

  const bodyHtml =
    P(escapeHtml(hello)) +
    P(`Vous avez demandé à réinitialiser le mot de passe de votre compte ${BRAND}.`) +
    P(`Ce compte a été créé avec <b>Google</b> : il n'a pas de mot de passe ${BRAND} à réinitialiser. Pour vous connecter, choisissez « Continuer avec Google » sur la page de connexion et sélectionnez le compte <b>${escapeHtml(opts.email)}</b>.`) +
    `<div style="margin-top:16px;padding:12px 14px;border-radius:10px;background:#eef3ff;border-left:4px solid ${ROYAL};font-size:13px;line-height:1.55;color:${INK};">` +
    `Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : aucune modification n'a été faite sur votre compte.` +
    `</div>`;
  const html = layout({
    preheader: `Votre compte ${BRAND} se connecte avec Google, sans mot de passe.`,
    title: "Votre compte utilise Google",
    bodyHtml,
    footerNote: `Cet e-mail a été envoyé à <b>${escapeHtml(opts.email)}</b> à la suite d'une demande de réinitialisation de mot de passe.`,
  });
  const text = [
    hello,
    "",
    `Vous avez demandé à réinitialiser le mot de passe de votre compte ${BRAND}.`,
    "Ce compte a été créé avec Google : il n'a pas de mot de passe à réinitialiser.",
    "Pour vous connecter, choisissez « Continuer avec Google » sur la page de connexion.",
    "Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : aucune modification n'a été faite.",
    "",
    `${BRAND} — Le marché en ligne`,
  ].join("\n");
  return { subject, html, text };
}

export async function sendGoogleAccountEmail(opts: { to: string; name: string }): Promise<MailResult> {
  const mail = buildGoogleAccountEmail({ name: opts.name, email: opts.to });
  return sendMail({ to: opts.to, toName: opts.name || undefined, subject: mail.subject, html: mail.html, text: mail.text });
}
