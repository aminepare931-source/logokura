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
  api/                        routes serveur : auth (inscription, connexion, Google, mot de passe, mot de passe oublié,
                              session), messages, notifications, uploads, produits, boutiques, commandes, santé,
                              diagnostic, purge planifiée /api/cron/cleanup
db/
  schema.ts                   schéma Drizzle (users, shops, products, orders, messages, notifications, sessions, password_resets)
drizzle/                      migrations SQL (0000 base, 0001 Google + images + paiement, 0002 jetons de mot de passe oublié)
lib/
  auth.ts                     hachage scrypt, sessions en base + cookie httpOnly
  auth-emails.ts              modèles d'e-mails (lien de réinitialisation, compte Google)
  chat.ts                     résolution de l'interlocuteur (id, e-mail, nom de boutique)
  cron.ts                     protection des tâches planifiées (CRON_SECRET)
  mail.ts                     envoi d'e-mails via Brevo (API HTTP v3, sans SDK)
  storage.ts                  stockage des images : Vercel Blob → R2 (repli) → disque local (dev)
vercel.json                   tâche planifiée Vercel Cron : purge quotidienne à 03:00 UTC
.env.example                  modèle de toutes les variables d'environnement (sans vraie clé)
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
| Connexion / inscription (2 étapes, nouvel appareil), mot de passe oublié | `src/enhancements/31-auth-pro.js` et `37-google.js` |
| Synchronisation des comptes et messagerie en ligne | `src/enhancements/38-messagerie-serveur.js`, `app/api/messages/` |
| Annonces, panier et commandes en ligne (Neon) | `src/enhancements/39-annonces-commandes-serveur.js`, `app/api/products/`, `app/api/orders/`, `lib/orders.ts` |
| Stockage des images | `lib/storage.ts` |
| Envoi d'e-mails (Brevo) et modèles | `lib/mail.ts`, `lib/auth-emails.ts` |
| Mot de passe oublié (routes serveur) | `app/api/auth/forgot/route.ts`, `app/api/auth/reset/route.ts` |
| Purge quotidienne (Vercel Cron) | `app/api/cron/cleanup/route.ts`, `vercel.json` |
| Diagnostic (base, routes, services) | `lib/diagnostics.ts`, `app/diagnostic/page.tsx` |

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
| `DATABASE_URL` | Base Neon (Postgres) : comptes, sessions, boutiques, produits, commandes, messages, notifications, jetons de mot de passe oublié | routes serveur en 503, comptes et messagerie restent locaux |
| `BLOB_READ_WRITE_TOKEN` | Envoi des images sur Vercel Blob (offre Hobby gratuite) | repli sur R2 si les 5 variables `R2_*` sont présentes, sinon disque local (non conservé sur Vercel) |
| `BREVO_API_KEY` + `BREVO_SENDER_EMAIL` (+ `BREVO_SENDER_NAME`, facultatif) | E-mails transactionnels via **Brevo** : lien de mot de passe oublié, message aux comptes Google | `/api/auth/forgot` répond 503 `mail_not_configured`, le reste du site fonctionne |
| `CRON_SECRET` | Clé secrète de la purge planifiée : Vercel Cron envoie `Authorization: Bearer <CRON_SECRET>` à `/api/cron/cleanup` | la purge ne s'exécute pas (503 `cron_not_configured`), sessions expirées et vieux jetons s'accumulent |

Toutes les variables sont listées dans **`.env.example`** (sans vraie clé). Après avoir ajouté ou modifié une variable `NEXT_PUBLIC_*`, relancez un déploiement (elle est intégrée au moment du build).

### Services branchés (tous gratuits, sans carte bancaire)

| Besoin | Service | État | Offre gratuite |
|---|---|---|---|
| Base de données | **Neon** (PostgreSQL) | branché, 8 tables | 4 Go de stockage, 100 Go de transfert disque |
| Images | **Vercel Blob** | branché | 1 Go, 2 000 écritures/mois |
| Comptes | E-mail + mot de passe (scrypt, session cookie `httpOnly`) et **Google OAuth** | branché | gratuit |
| Anti-robot | **Cloudflare Turnstile** | branché (repli : calcul local) | gratuit |
| E-mails | **Brevo** (API HTTP v3) | branché et **actif en production** : clé API restreinte (emails transactionnels uniquement), expéditeur vérifié `aminepare931@gmail.com` (nom affiché « Lôgôkura »), envoi réel livré vérifié le 31 déc 2026 | 300 e-mails/jour |
| Tâches planifiées | **Vercel Cron** → `/api/cron/cleanup` chaque nuit à 03:00 UTC | branché, protégé par `CRON_SECRET` | 2 tâches/jour sur Hobby |

### Mot de passe oublié (Brevo)

1. Sur l'écran de connexion, « Mot de passe oublié ? » ouvre le formulaire d'e-mail (`#v-oubli`).
2. `POST /api/auth/forgot` répond toujours `{ ok: true }` (le même message que le compte existe ou non). Si le compte existe, un jeton aléatoire de 32 octets est créé : seul son **hash SHA-256** est stocké dans `password_resets`, avec une validité de **30 minutes**. L'e-mail part via Brevo avec un lien `https://logokura.vercel.app/#v-reset~JETON`.
3. Quotas : 1 demande par minute et par compte, 3 par 15 minutes et par compte, 15 par 15 minutes et par IP (en mémoire d'instance).
4. Le lien ouvre « Nouveau mot de passe » (`#v-reset~JETON`), même sur un appareil neuf (l'onboarding est sauté). `POST /api/auth/reset` vérifie le jeton, remplace le mot de passe (scrypt), marque le jeton comme utilisé, supprime tous les jetons du compte et **ferme toutes les sessions**. L'utilisateur se reconnecte avec le nouveau mot de passe.
5. Un compte créé avec Google reçoit un e-mail explicatif (pas de lien de réinitialisation, aucun jeton créé).
6. Sur un appareil qui connaissait déjà le compte, la connexion vérifie d'abord le mot de passe auprès du serveur (si le réseau répond) et met à jour l'empreinte locale ; hors ligne, la connexion locale reste possible.
7. Si Brevo refuse l'envoi, la route répond 502 `mail_failed` et le jeton est retiré.
8. Brevo réécrit l'adresse d'expédition des adresses gratuites (Gmail…) vers son domaine `…@brevosend.com` pour respecter DMARC ; le nom affiché reste « Lôgôkura ». Pour envoyer depuis un domaine propre, il faudrait valider un domaine dans Brevo (DNS) et changer `BREVO_SENDER_EMAIL`.

### Purge planifiée (Vercel Cron)

`vercel.json` déclare une tâche quotidienne (`0 3 * * *`) sur `GET /api/cron/cleanup`, protégée par `Authorization: Bearer <CRON_SECRET>` (comparaison à temps constant). La route supprime :

- les **sessions expirées** ;
- les **jetons de mot de passe oublié** de plus de 24 h (le lien n'est valable que 30 minutes) ;
- les **notifications lues** de plus de 90 jours (les notifications non lues ne sont jamais supprimées par la purge).

Sans `CRON_SECRET`, la route répond 503 `cron_not_configured` et ne supprime rien. Test manuel possible : `curl -H "Authorization: Bearer <CRON_SECRET>" https://logokura.vercel.app/api/cron/cleanup`.

### Services qui demandent un compte ou une clé externe (prêts à brancher, pas encore actifs)

| Besoin | Service envisagé | Ce qu'il faut fournir |
|---|---|---|
| Paiement Mobile Money (Orange Money, Moov Money, Wave) | **CinetPay** (agrégateur) ou direct opérateur | compte marchand + `CINETPAY_APIKEY`, `CINETPAY_SITE_ID`, URL de notification ; et brancher d'abord commandes/panier sur le serveur |
| Surveillance des erreurs | **Sentry** (offre gratuite) | DSN du projet (`SENTRY_DSN`) |
| Notifications push (téléphone, onglet fermé) | **Web Push** (VAPID, gratuit, sans compte) | générer les clés VAPID, ajouter un service worker et une table d'abonnements ; non testable dans cet environnement (le service push de Chrome y est refusé) |
| Analyses d'audience | **Umami** (auto-hébergé ou cloud) ou **Vercel Analytics** | compte ou instance + identifiant de site |
| Recherche produits avancée | **Meilisearch** (auto-hébergé) | serveur et clé de recherche |
| Live public | **LiveKit** / **Cloudflare Stream** | compte et clés du service de streaming |

Aucun de ces services n'est branché à ce jour : ajouter une variable sans code ne servirait à rien, et aucun n'est nécessaire au fonctionnement actuel du site.

## Limites actuelles (à connaître)

- **Comptes et messagerie en ligne** : un compte créé avec un e-mail et un mot de passe est enregistré dans Neon (mot de passe haché avec scrypt, session par cookie `httpOnly` de 30 jours) ; un compte Google est vérifié côté serveur (`/api/auth/google`). Les messages entre ces comptes sont enregistrés dans Neon et arrivent sur tous les appareils par interrogation toutes les 3,5 s dans une conversation ouverte (20 s ailleurs, pour la pastille). Sur un nouvel appareil, la connexion par e-mail reconnaît le compte en ligne (`/api/auth/lookup`) et demande le mot de passe. Un compte sans e-mail (téléphone seul) reste local à l'appareil.
- **Mot de passe oublié** : le parcours complet est en place (UI, routes, jetons hachés, quotas, sessions fermées) et **actif en production** : Brevo est configuré dans Vercel (`BREVO_API_KEY`, `BREVO_SENDER_EMAIL=aminepare931@gmail.com`, `BREVO_SENDER_NAME=Lôgôkura`) et un envoi réel a été livré (événements Brevo `sent` puis `delivered` le 31 déc 2026). Sans ces variables, `/api/auth/forgot` répond 503 `mail_not_configured` et la page affiche « L'envoi d'e-mails n'est pas encore activé sur ce site ». Limite de l'offre gratuite : 300 e-mails/jour. La clé Brevo « Logokura Vercel » est restreinte aux e-mails transactionnels et expire le 31 déc 2027 (ou après 90 jours d'inactivité) : à renouveler si besoin. Brevo réécrit l'adresse d'expédition vers `…@brevosend.com` (DMARC des adresses gratuites) ; le nom affiché reste « Lôgôkura ».
- **Notifications** : la cloche d'application et la messagerie fonctionnent par interrogation périodique (pas de push téléphone tant que Web Push n'est pas ajouté, voir le tableau ci-dessus).
- **Annonces, panier et commandes (comptes en ligne)** : pour un compte connecté, les annonces du vendeur sont enregistrées dans Neon (`/api/products`, photos via `/api/uploads` puis Vercel Blob), le catalogue public les lit depuis le serveur, et les commandes sont créées côté serveur (`/api/orders`, une commande par boutique, stock verrouillé, total recalculé au prix catalogue). Le vendeur voit les commandes reçues et peut les confirmer/livrer/annuler ; l'acheteur peut annuler tant que la commande est en attente. La synchronisation se fait au démarrage et par interrogation périodique (pause quand l'onglet est caché).
- **Limites de ce lot** : panier/commandes entièrement locaux pour les boutiques de démonstration (sans compte en ligne) ; pas de paiement Mobile Money réel (choix du moyen enregistré, paiement à brancher) ; pas de photos/vocaux dans la messagerie en ligne ; pas d'upload vidéo produit côté serveur ; variantes/gros/campagnes/coupons/frais de livraison avancés restent locaux ou indicatifs ; l'adresse de livraison détaillée n'est pas encore affichée dans l'écran « Commandes reçues » du vendeur (elle est transmise avec la commande et dans le message/notif) ; le parrainage n'est pas branché sur le serveur.
- **Shopping en direct** : la vidéo passe en WebRTC entre onglets du même navigateur (démo). Pour des lives publics, il faut un service de streaming (LiveKit, Agora, Cloudflare Stream…) et un serveur.
- Les produits ajoutés pendant un direct (nom, prix, photo) ne sont pas des annonces du catalogue : le client écrit « Je le veux » au vendeur.

## Feuille de route conseillée

1. **Paiements Mobile Money réels** : brancher le paiement (CinetPay / opérateur) sur les commandes serveur, puis ajouter photos/vocaux dans la messagerie en ligne et upload vidéo produit.
2. **Suite de la migration Next.js** (la base est en place) : pages produits et boutiques rendues côté serveur (indispensable pour apparaître sur Google), puis composants React, page par page, en gardant l'ancien site actif.
3. **Paiement mobile** (Orange Money, Moov Money, Wave) via un agrégateur (CinetPay…).
4. **Live public** avec un service de streaming.
5. **Domaine propre pour les e-mails** (facultatif) : valider un domaine dans Brevo pour envoyer depuis ce domaine au lieu de l'adresse Gmail réécrite en `…@brevosend.com`.
6. **Surveillance des erreurs** (Sentry) et **analyses d'audience** (Umami) quand un compte sera créé.

## Tests

```bash
pip install playwright && playwright install chromium
npm run build && npm start &          # serveur sur le port 3000
BASE_URL=http://localhost:3000 python3 tests/smoke.py
```
