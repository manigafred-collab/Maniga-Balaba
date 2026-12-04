# État du projet — 3 décembre 2026 (19 h UTC)

Ce document distingue ce qui **fonctionne et a été vérifié**, ce qui **fonctionne en mode simulé**, et ce qui **n'est pas fait**. Il est mis à jour à chaque étape importante. Aucun résultat n'y est annoncé sans avoir été exécuté.

## 1. Vérifications réellement exécutées

**Confirmation, anti-fraude, livraison, notifications, premiers pas** — branche `livraison`, GitHub Actions du 3 décembre 2026 (exécution 47204364891) : **toutes les étapes réussies** — 127 tests unitaires (dont chiffrement Web Push vérifié par déchiffrement selon la RFC 8291 et signature VAPID), 36 tests PostgreSQL (dont ordre de la file d'appels, doublons, numéros bloqués, soldes des livreurs, conseils envoyés une seule fois), 23 tests de bout en bout (dont « Injoignable », confirmation, ajout d'un livreur et feuille de route). Migration `0003` appliquée à la base de production (succès). Non vérifiée en conditions réelles : la réception d'une notification sur un vrai téléphone.

**Boutique, équipe, comptes** — branche `boutique`, GitHub Actions du 3 décembre 2026 (exécution 47179101518, commit `f6db3dc`) : **toutes les étapes réussies**. Next.js 16.5.0, PostgreSQL 16.

| Vérification | Résultat |
| --- | --- |
| Tests unitaires | **119 / 119** réussis (dont monnaies, prix, codes promo, livraison, formulaire, CSV, Meta, chiffrement, Google, lecture de page fournisseur, rendu des produits) |
| Tests d'intégration PostgreSQL 16 | **31 / 31** réussis (dont commandes parallèles : numéros sans doublon, jamais plus vendu que le stock) |
| Tests de bout en bout | **23 / 23** réussis, dont le parcours boutique : produit créé → livraison réglée → site publié → commande d'un visiteur → confirmation → stock décrémenté → export CSV |
| Migration `0002_boutique.sql` sur la base de production | appliquée le 3 décembre 2026 à 18 h 56 UTC (workflow « Mise à jour de la base », succès) |
| Aperçu Vercel de la branche | construit avec succès ; **validé par le propriétaire** le 3 décembre 2026 (produit avec photo, livraison, section Produits, commande d'un visiteur, traitement) |
| Envoi d'images vers Supabase Storage en production | **confirmé** par le propriétaire (photo de produit affichée) |

Non vérifiés en conditions réelles (aucun compte de test disponible) : envoi vers Meta (API Conversions), pixels Meta et TikTok dans un navigateur, Google Sheets, connexion Google, Turnstile, création de fiche par l'IA avec une vraie photo.

**Socle de la plateforme** :

**GitHub Actions** (`.github/workflows/ci.yml`), exécution du 2 décembre 2026 à 23 h 02 UTC sur le commit `046296d` : **toutes les étapes réussies**. Environnement : Node 22, Next.js 16.5.0, PostgreSQL 16.

| Vérification | Résultat |
| --- | --- |
| Types TypeScript (`npm run typecheck`) | réussi |
| Tests unitaires (`npm test`) | **85 / 85** réussis |
| Migrations (`npm run db:migrate`) | réussies |
| Tests d'intégration PostgreSQL 16 (`npm run test:integration`) | **18 / 18** réussis |
| Construction de l'application (`npm run build`) | réussie |
| Tests de bout en bout Playwright (`npm run test:e2e`) | **22 / 22** réussis : parcours complet sur ordinateur (inscription → confirmation de l'e-mail → génération → modification au clic → annuler/rétablir → publication → visite du site public → robots.txt), isolation entre deux clients via l'API et l'atelier, 8 pages publiques sur ordinateur et sur téléphone (sans débordement horizontal), accès refusé à l'espace client et à l'administration sans connexion |
| Mesure du moteur, IA simulée (`npm run perf:express -- 20`) | P95 < 0,01 s — **ne mesure que la plateforme**, pas un modèle de langage |

Ces tests ont révélé puis permis de corriger un défaut réel : l'indicateur d'enregistrement de l'atelier pouvait rester bloqué sur « Enregistrement… » après annuler puis rétablir.

**Premières mesures en production** (3 décembre 2026, https://maniga-balaba.vercel.app, Anthropic : claude-haiku-5-5 pour l'analyse, claude-sonnet-5-5 pour la rédaction, **une seule génération** — ce n'est pas encore une statistique P50/P95) :

| Mesure | Valeur |
| --- | --- |
| Premier aperçu (côté serveur) | 0,0 s (le squelette n'attend pas l'IA) |
| Site complet (3 pages rédigées) | **12,3 s** |
| Appels IA | 3 (rédaction), 7 749 jetons, 0 secours, 0 erreur |
| Coût | 0,040 $ |
| Modification par l'assistant (« Mets les couleurs prune, doré et rose poudré ») | réussie, IA réelle |

Ces chiffres seront consolidés (P50/P95 sur 30 jours) dans Administration → Vue d'ensemble au fil des générations.

## 2. Fonctionnel (code complet, testé comme indiqué ci-dessus)

- **Site vitrine** : accueil (bouton « Je génère mon site », métiers, démonstration au défilement dans un atelier illustré, « Zéro faux avis », protection des commandes, comparaison, FAQ), **essai sans compte** (/essai : premier aperçu calculé dans le navigateur, puis inscription avec la description reprise), contact WhatsApp si `NEXT_PUBLIC_SUPPORT_WHATSAPP` est renseigné, fonctionnalités, galerie des 20 modèles avec démonstrations, exemples, FAQ, contact, signalement, mentions légales. Les tarifs ne sont plus publics : ils s'affichent dans l'espace client (Abonnement et factures) après connexion ; l'ancienne adresse /tarifs y renvoie.
- **Comptes** : inscription, confirmation d'e-mail, connexion, mot de passe oublié, changement de mot de passe, déconnexion des autres appareils, premier administrateur par `ADMIN_EMAILS` (après confirmation de l'adresse).
- **Moteur Express** : analyse, 20 modèles sectoriels, aperçu progressif en direct, rédaction par l'IA page par page, garde-fou contre les affirmations inventées, secours déterministe, mesures P50/P95.
- **Atelier** : trois panneaux, aperçu ordinateur/tablette/téléphone, sélection au clic, édition de tous les champs (textes, liens, images, icônes, options, listes), sections (ajout, déplacement, duplication, masquage, suppression confirmée), pages, style, coordonnées, SEO, annuler/rétablir, enregistrement automatique avec détection de conflit, assistant avec aperçu et confirmation des suppressions, versions et restauration.
- **Publication** : sous-domaine, dépublication, remise en ligne d'une version, domaines personnels vérifiés par TXT, métadonnées SEO, Open Graph, JSON-LD limité aux informations fournies, sitemap.xml et robots.txt par site, formulaire de contact avec anti-robot.
- **Offres et crédits** : quotas par offre (sites, pages, domaines, stockage, mention), registre de crédits idempotent, recharge mensuelle, crédits rendus en cas d'échec, plafond IA journalier global.
- **Boutique (chaque site)** : produits (photos, variantes, offres par quantité, prix barré, stock, brouillon), création de fiche par l'IA à partir d'une photo ou d'un lien fournisseur (prix jamais inventé, photos du fournisseur importées seulement après confirmation des droits), pages produit `/produit/<adresse>`, section « Produits », commande à la livraison (montants recalculés par le serveur, stock et numérotation atomiques, code promo, livraison offerte, à prix unique ou par zones), suivi des commandes (statuts, historique, appel et message WhatsApp prérempli, saisie manuelle, export CSV protégé contre les formules), tableau de bord (visites sans cookie, commandes, conversion, encaissé, confirmation, livraison, meilleures ventes), codes promo, compte à rebours jusqu'à une date réelle, pixels Meta et TikTok, API Conversions Meta (données hachées, jeton chiffré), Google Sheets par script Apps Script, e-mail à chaque commande.
- **Confirmation des commandes** : file d'appels (rappels dus d'abord, puis jamais appelées, puis injoignables), « Injoignable », « À rappeler » avec date, notes internes, responsable de chaque commande, actions groupées (confirmer, expédier, attribuer), confirmations par membre dans le tableau de bord.
- **Anti-fraude** : doublons signalés (même numéro, même produit, moins de 24 h), historique du client (commandes livrées et refusées), numéros bloqués (commandes en ligne refusées).
- **Livraison** : livreurs, attribution des commandes, bordereaux à coller sur les colis et feuille de route imprimables, argent encaissé, versements et reste dû par livreur.
- **Notifications** : alerte sur téléphone ou ordinateur à chaque commande (Web Push, clés créées par la plateforme ; sur iPhone, après ajout à l'écran d'accueil). Premiers pas affichés dans l'espace client et trois conseils par e-mail au plus (tâche quotidienne, désactivable dans Paramètres).
- **Équipe** : invitations par lien réservé à une adresse e-mail (7 jours), rôles éditeur/lecteur, retrait, départ, changement d'espace de travail ; nombre de membres limité par offre.
- **Compte** : connexion avec Google (si configurée), vérification anti-robots Turnstile à l'inscription (si configurée), suppression du compte en libre-service ; espace client installable sur téléphone (manifeste et icônes).
- **Paiement par carte** : Stripe Checkout, activation **uniquement** sur notification signée vérifiée côté serveur, idempotente.
- **Exploitation** : migration de la base de production et sauvegarde hebdomadaire chiffrée par workflows GitHub (lancement manuel confirmé pour la migration) ; confirmation manuelle d'un e-mail par l'administrateur tant que l'envoi d'e-mails n'est pas configuré.
- **Administration** : vue d'ensemble (P50/P95, taux de réussite, dépense IA), utilisateurs (suspension, rôles, offre et crédits manuels), projets (retrait de la ligne avec motif), générations, IA et coûts, modèles, signalements, journal d'audit.
- **Sécurité** : voir docs/ARCHITECTURE.md (isolation testée, CSP, limites de débit, contrôle des fichiers, protection contre l'injection de consignes).

## 3. Simulé tant que les clés ne sont pas fournies

| Service | Comportement simulé | Pour l'activer |
| --- | --- | --- |
| IA | textes des modèles ; l'assistant comprend les demandes simples (couleurs, polices, pages, sections, espacements, animations) | `AI_PROVIDER` + clé + modèles |
| Base de données | mémoire, **perdue au redémarrage** | `DATABASE_URL` |
| Images | disque local (développement) ; envoi refusé sur Vercel | `SUPABASE_URL`, `SUPABASE_SECRET_KEY` |
| E-mails | écrits dans le journal du serveur | `RESEND_API_KEY`, `MAIL_FROM` |
| Paiement par carte | désactivé ; changement d'offre par l'administrateur | clés et prix Stripe |
| Connexion avec Google | bouton masqué | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| Anti-robots Turnstile | désactivé (limites de débit et pot de miel seulement) | `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` |
| Chiffrement des jetons Meta | jeton gardé côté serveur sans chiffrement | `DATA_ENCRYPTION_KEY` |

L'interface et l'administration affichent un bandeau lorsque l'un de ces services est simulé.

## 4. Non implémenté (à faire)

| Élément | Situation |
| --- | --- |
| **Mobile Money** (Orange Money, MTN, Wave…) | interface prévue dans `payments.ts`, aucun prestataire branché (choix de l'agrégateur et compte marchand nécessaires) |
| **Certificats des domaines personnels** | vérification DNS faite ; l'ajout du domaine chez l'hébergeur (et donc le HTTPS) reste manuel |
| **Moteur avancé** (génération plus poussée, sur mesure) | interface seulement (`src/engine/advanced`) |
| Résiliation d'abonnement en libre-service | via le support ou Stripe ; pas de portail client |
| Export des données personnelles en libre-service | sur demande au support (les commandes s'exportent en CSV) |
| Historique des conversations avec l'assistant | non conservé (seules les demandes sont journalisées dans « Générations ») |
| Paiement en ligne sur les boutiques des clients | commandes à la livraison uniquement ; Mobile Money et carte demandent un compte marchand (agrégateur) |
| Panier multi-produits | une commande par page produit (lot et quantité possibles) ; l'API accepte déjà plusieurs articles |
| Livreurs (LivreurBI…) | nécessite la documentation de leur API et un compte |
| Bibliothèque de publicités | non reproduite (conditions d'utilisation de Meta) |
| Bandeau de consentement aux cookies des pixels | à ajouter si des visiteurs européens sont visés (RGPD) |
| Relances par WhatsApp | conseils d'accueil par e-mail seulement (WhatsApp exige l'API WhatsApp Business et un compte Meta) |
| Limiteur de débit partagé entre plusieurs serveurs | en mémoire par instance |
| Fichier de verrouillage des dépendances (`package-lock.json`) | absent : chaque installation prend les dernières versions compatibles (la CI a installé Next.js 16.5.0). Le fichier généré par la CI figure dans ses rapports téléchargeables ; à ajouter au dépôt pour figer les versions |
| Interface de la plateforme en anglais | sites générés en français ou en anglais ; plateforme en français |

## 5. Limites connues

- Deux générations lancées exactement en même temps par le même espace peuvent dépasser le solde de crédits d'une génération (vérification puis débit non atomiques). Les limites de débit rendent ce cas rare.
- L'aperçu d'une ancienne version ne conserve pas la version lorsqu'on navigue entre ses pages (les liens ramènent au brouillon).
- Le temps de génération avec une vraie IA n'a été mesuré qu'**une fois** (12,3 s) : le P95 reste à établir sur un nombre suffisant de générations.
