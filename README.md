# Lôgôkura — le marché en ligne

Marketplace panafricaine (lancement en Afrique de l’Ouest) : produits, boutiques, vendeurs, panier, commandes, messagerie et **Shopping en direct** (live de vente).
Le design s'inspire d'Amazon et d'Alibaba (mobile en priorité).

> Le nom « Lôgôkura » (« nouveau marché » en dioula) se change dans la constante `BRAND` de `public/js/legacy/05-catalog-and-helpers.js`,
> dans `app/layout.tsx` (titre et balises meta) et dans `app/manifest.ts`.
> Le logo est dans `public/assets/brand/` (logo complet et icône seule) ; les icônes d'appli sont `public/assets/icon-192.png`, `icon-512.png` et `apple-touch-icon.png`.
> Couleurs de la marque : bleu nuit `#052773`, bleu roi `#1257fa`, orange `#fd6f00`.

## Next.js

Le site tourne maintenant sur **Next.js 15 (App Router) + TypeScript + React 19**.
L'application d'origine est conservée telle quelle : la page `/` (`app/page.tsx`) sert la coquille HTML de `legacy/shell.html`
et les scripts de `public/js/` s'exécutent dans le même ordre qu'avant. React ne réécrit jamais ce contenu.
Les nouvelles pages peuvent être écrites en React, route par route, dans `app/`, sans casser l'existant (migration progressive).

## Démarrer

Node 18.18 ou plus.

```bash
npm install
npm run dev            # http://localhost:3000 (rechargement automatique)
npm run build          # assemble src/enhancements/ puis compile Next.js
npm start              # sert la version compilée sur http://localhost:3000
```

La caméra du live demande `localhost` ou `https`.

## Structure

```
app/
  layout.tsx                  <html>, titre, balises meta, styles de base
  page.tsx                    page d'accueil : rend legacy/shell.html tel quel
  manifest.ts                 installation sur l'écran d'accueil du téléphone (PWA)
  api/                        routes serveur : auth (inscription, connexion, Google, mot de passe, session),
                              messages, uploads, produits, boutiques, commandes, santé, diagnostic
db/
  schema.ts                   schéma Drizzle (users, shops, products, orders, messages, sessions…)
drizzle/                      migrations SQL (0000 base, 0001 Google + images + paiement)
lib/
  auth.ts                     hachage scrypt, sessions en base + cookie httpOnly
  chat.ts                     résolution de l'interlocuteur (id, e-mail, nom de boutique)
  storage.ts                  stockage des images : Vercel Blob → R2 (repli) → disque local (dev)
legacy/shell.html             structure HTML de l'application d'origine + chargement des CSS/JS
public/
  assets/                     images (produits, rayons, bannières), polices, icônes
  css/
    base.css                  thème et composants d'origine
    fonts.css                 police Plus Jakarta Sans
    enhancements/             styles des fonctionnalités ajoutées, un fichier par thème (01 → 14)
  js/
    legacy/                   modules d'origine, 01 → 23, chargés dans l'ordre (ils partagent leurs variables)
    enhancements.js           GÉNÉRÉ par « npm run build:legacy » : ne pas modifier à la main
src/enhancements/             sources des fonctionnalités ajoutées, un fichier par fonctionnalité (00 → 38)
build.mjs                     assemble src/enhancements/ en public/js/enhancements.js
tests/smoke.py                test de fumée (Playwright)
```

### Où modifier quoi

| Je veux changer… | Fichier |
|---|---|
| Le titre et la description pour Google | `app/layout.tsx` |
| Le nom du site, le numéro WhatsApp, les produits et rayons de démonstration | `public/js/legacy/05-catalog-and-helpers.js` |
| La liste des villes | `public/js/legacy/01-cities.js` |
| Les règles et le centre d'aide | `src/enhancements/04-auth-security.js` et `11-account-settings.js` |
| Tableau de bord vendeur, Mes annonces | `src/enhancements/05-…`, `06-…` |
| Fiche produit | `src/enhancements/07-product-page.js` |
| Filtres, catégories | `src/enhancements/09-…`, `10-…` |
| Compte et paramètres | `src/enhancements/11-account-settings.js` |
| Shopping en direct | `src/enhancements/12-shopping-live.js` |
| Connexion / inscription (2 étapes, nouvel appareil) | `src/enhancements/31-auth-pro.js` et `37-google.js` |
| Synchronisation des comptes et messagerie en ligne | `src/enhancements/38-messagerie-serveur.js`, `app/api/messages/` |
| Stockage des images | `lib/storage.ts` |

Après une modification dans `src/enhancements/` : `npm run build:legacy` (ou `npm run build`), puis commiter aussi `public/js/enhancements.js`.

### Ajouter une page en React

Créer un dossier dans `app/`, par exemple `app/boutique/[id]/page.tsx`. Elle sera rendue côté serveur (bon pour Google)
et accessible à l'adresse `/boutique/123`. La page d'accueil existante n'est pas modifiée.

## Déployer

- **Vercel** (recommandé) : importer le dépôt, Vercel détecte Next.js automatiquement. Aucun réglage nécessaire.
- **Netlify** : importer le dépôt, Next.js est détecté automatiquement.
- GitHub Pages ne fait plus l'affaire tel quel : il ne sait pas compiler Next.js.

### Variables d'environnement (Vercel > Settings > Environment Variables)

| Variable | Rôle | Sans elle |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Adresse publique du site | — |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY` | Anti-robot Cloudflare Turnstile | petit calcul anti-robot à la place |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Connexion / inscription avec Google (client OAuth **Web** créé dans Google Cloud Console ; origines autorisées : `https://logokura.vercel.app` et `http://localhost:3000`) | bouton Google masqué, connexion par e-mail ou téléphone uniquement |
| `DATABASE_URL` | Base Neon (Postgres) : comptes, sessions, boutiques, produits, commandes, messages | routes serveur en 503, comptes et messagerie restent locaux |
| `BLOB_READ_WRITE_TOKEN` | Envoi des images sur Vercel Blob (offre Hobby gratuite) | repli sur R2 si les 5 variables `R2_*` sont présentes, sinon disque local (non conservé sur Vercel) |

Après avoir ajouté ou modifié une variable `NEXT_PUBLIC_*`, relancez un déploiement (elle est intégrée au moment du build).

## Limites actuelles (à connaître)

- **Comptes et messagerie en ligne** : un compte créé avec un e-mail et un mot de passe est enregistré dans Neon (mot de passe haché avec scrypt, session par cookie `httpOnly` de 30 jours) ; un compte Google est vérifié côté serveur (`/api/auth/google`). Les messages entre ces comptes sont enregistrés dans Neon et arrivent sur tous les appareils par interrogation toutes les 3,5 s dans une conversation ouverte (20 s ailleurs, pour la pastille). Sur un nouvel appareil, la connexion par e-mail reconnaît le compte en ligne (`/api/auth/lookup`) et demande le mot de passe. Un compte sans e-mail (téléphone seul) reste local à l'appareil.
- **Pas encore en ligne** : annonces, panier et commandes restent dans le navigateur (`localStorage`) de chaque appareil. Les boutiques de démonstration sans compte en ligne répondent automatiquement en local. L'envoi de photos et de messages vocaux dans une conversation en ligne n'est pas encore disponible (les routes `/api/uploads` et Vercel Blob sont prêtes pour les images).
- **Shopping en direct** : la vidéo passe en WebRTC entre onglets du même navigateur (démo). Pour des lives publics, il faut un service de streaming (LiveKit, Agora, Cloudflare Stream…) et un serveur.
- Les produits ajoutés pendant un direct (nom, prix, photo) ne sont pas des annonces du catalogue : le client écrit « Je le veux » au vendeur.

## Feuille de route conseillée

1. **Annonces, commandes et paiements** : brancher le catalogue et les commandes sur les routes serveur existantes (Neon), puis ajouter les photos et vocaux dans la messagerie en ligne.
2. **Suite de la migration Next.js** (la base est en place) : pages produits et boutiques rendues côté serveur (indispensable pour apparaître sur Google), puis composants React, page par page, en gardant l'ancien site actif.
3. **Paiement mobile** (Orange Money, Moov Money, Wave) via un agrégateur.
4. **Live public** avec un service de streaming.

## Tests

```bash
pip install playwright && playwright install chromium
npm run build && npm start &          # serveur sur le port 3000
BASE_URL=http://localhost:3000 python3 tests/smoke.py
```
