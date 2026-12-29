import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

// Le nom du site (Lôgôkura) : le changer ici, dans app/manifest.ts
// et dans la constante BRAND de public/js/legacy/05-catalog-and-helpers.js.
import { ASSET_VERSION } from "./asset-version";

const BOOT_CSS =
  "html.mbf-boot #mbf-root{visibility:hidden}" +
  "html.mbf-boot body::before{content:'';position:fixed;left:50%;top:50%;width:38px;height:38px;margin:-19px 0 0 -19px;" +
  "border:4px solid rgba(18,87,250,.2);border-top-color:#1257fa;border-radius:50%;animation:mbfspin .8s linear infinite;z-index:9999}" +
  "@keyframes mbfspin{to{transform:rotate(360deg)}}";
// Cloudflare Turnstile : clé de site publique, lue au moment du build (Vercel > Settings > Environment Variables).
// Vide = le site garde l'ancien petit calcul anti-robot.
const TS_JS = `window.__TS_KEY=${JSON.stringify(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "")};`;
// Google : identifiant client OAuth public (créé dans Google Cloud Console, ajouté dans Vercel).
// Vide = le bouton « Continuer avec Google » est masqué et aucun script Google n'est chargé.
const GOOGLE_JS = `window.__GOOGLE_CLIENT_ID=${JSON.stringify(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "")};`;
const BOOT_JS =
  "document.documentElement.classList.add('mbf-boot');" +
  "setTimeout(function(){document.documentElement.classList.remove('mbf-boot')},8000);";

export const metadata: Metadata = {
  title: "Lôgôkura — Le marché en ligne",
  description: "Lôgôkura : achetez et vendez près de chez vous.",
  icons: { icon: "/assets/brand/logokura-icone.png", apple: "/assets/brand/logokura-icone.png" },
  openGraph: {
    title: "Lôgôkura",
    description: "Le marché en ligne : produits, boutiques et services près de chez vous.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#052773",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  // suppressHydrationWarning : les scripts d'origine modifient <html> (thème) et <body> avant que React ne s'initialise.
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        {/* Styles de base dans <head> : les scripts d'origine ajoutent leurs propres <style> après eux,
            et les feuilles public/css/enhancements/ (en fin de legacy/shell.html) passent après tout le reste. */}
        {/* Écran de chargement : l'application reste cachée tant que les scripts d'origine et les améliorations
            n'ont pas fini de construire la page, pour éviter l'affichage « qui saute » au démarrage.
            La classe mbf-boot est retirée à la fin de legacy/shell.html (sécurité : au plus tard après 8 s). */}
        <style dangerouslySetInnerHTML={{ __html: BOOT_CSS }} />
        <script dangerouslySetInnerHTML={{ __html: BOOT_JS + TS_JS + GOOGLE_JS }} />
        <link rel="stylesheet" href={`/css/fonts.css?v=${ASSET_VERSION}`} />
        <link rel="stylesheet" href={`/css/base.css?v=${ASSET_VERSION}`} />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
