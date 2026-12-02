# État du projet — 2 décembre 2026

Ce document distingue ce qui **fonctionne et a été vérifié**, ce qui **fonctionne en mode simulé**, et ce qui **n'est pas fait**. Il est mis à jour à chaque étape importante. Aucun résultat n'y est annoncé sans avoir été exécuté.

## 1. Vérifications réellement exécutées

Exécutées dans l'environnement de développement de Claude (Node 22, PostgreSQL 16 local), le 2 décembre 2026 :

| Vérification | Résultat | Remarque |
| --- | --- | --- |
| Types TypeScript (`tsc --noEmit`) | **réussi** | avec les vrais types de React 19 et de `postgres` 3.4 ; ceux de Next.js et de lucide-react étaient remplacés localement par des déclarations minimales (le registre npm n'était pas accessible). Les fichiers Playwright n'ont pas pu être vérifiés localement. |
| Tests unitaires (`npm test`) | **85 / 85 réussis** | dépôt en mémoire, IA simulée |
| Tests d'intégration PostgreSQL 16 (`npm run test:integration`) | **18 / 18 réussis** | même suite de services + contrat du dépôt, sur une vraie base |
| Migrations (`npm run db:migrate`) | **réussies**, idempotentes | exécutées deux fois de suite sans erreur |
| Mesure du moteur, IA simulée (`npm run perf:express -- 20`) | 20 générations, P95 < 0,01 s | **ne mesure que la plateforme**, pas un modèle de langage |

**Pas encore exécutés** : construction Next.js (`npm run build`), tests de bout en bout Playwright, mesure avec une vraie IA. Ils sont prévus dans GitHub Actions (`.github/workflows/ci.yml`) et s'exécuteront au premier envoi du code sur GitHub. Tant que la CI n'a pas tourné, la construction de l'application n'est pas garantie.

## 2. Fonctionnel (code complet, testé comme indiqué ci-dessus)

- **Site vitrine** : accueil, fonctionnalités, galerie des 20 modèles avec démonstrations, exemples, tarifs (prix lus depuis la configuration), FAQ, contact, signalement, mentions légales.
- **Comptes** : inscription, confirmation d'e-mail, connexion, mot de passe oublié, changement de mot de passe, déconnexion des autres appareils, premier administrateur par `ADMIN_EMAILS` (après confirmation de l'adresse).
- **Moteur Express** : analyse, 20 modèles sectoriels, aperçu progressif en direct, rédaction par l'IA page par page, garde-fou contre les affirmations inventées, secours déterministe, mesures P50/P95.
- **Atelier** : trois panneaux, aperçu ordinateur/tablette/téléphone, sélection au clic, édition de tous les champs (textes, liens, images, icônes, options, listes), sections (ajout, déplacement, duplication, masquage, suppression confirmée), pages, style, coordonnées, SEO, annuler/rétablir, enregistrement automatique avec détection de conflit, assistant avec aperçu et confirmation des suppressions, versions et restauration.
- **Publication** : sous-domaine, dépublication, remise en ligne d'une version, domaines personnels vérifiés par TXT, métadonnées SEO, Open Graph, JSON-LD limité aux informations fournies, sitemap.xml et robots.txt par site, formulaire de contact avec anti-robot.
- **Offres et crédits** : quotas par offre (sites, pages, domaines, stockage, mention), registre de crédits idempotent, recharge mensuelle, crédits rendus en cas d'échec, plafond IA journalier global.
- **Paiement par carte** : Stripe Checkout, activation **uniquement** sur notification signée vérifiée côté serveur, idempotente.
- **Administration** : vue d'ensemble (P50/P95, taux de réussite, dépense IA), utilisateurs (suspension, rôles, offre et crédits manuels), projets (retrait de la ligne avec motif), générations, IA et coûts, modèles, signalements, journal d'audit.
- **Sécurité** : voir docs/ARCHITECTURE.md (isolation testée, CSP, limites de débit, contrôle des fichiers, protection contre l'injection de consignes).

## 3. Simulé tant que les clés ne sont pas fournies

| Service | Comportement simulé | Pour l'activer |
| --- | --- | --- |
| IA | textes des modèles ; l'assistant comprend les demandes simples (couleurs, polices, pages, sections, espacements, animations) | `AI_PROVIDER` + clé + modèles |
| Base de données | mémoire, **perdue au redémarrage** | `DATABASE_URL` |
| E-mails | écrits dans le journal du serveur | `RESEND_API_KEY`, `MAIL_FROM` |
| Paiement par carte | désactivé ; changement d'offre par l'administrateur | clés et prix Stripe |

L'interface et l'administration affichent un bandeau lorsque l'un de ces services est simulé.

## 4. Non implémenté (à faire)

| Élément | Situation |
| --- | --- |
| **Mobile Money** (Orange Money, MTN, Wave…) | interface prévue dans `payments.ts`, aucun prestataire branché (choix de l'agrégateur et compte marchand nécessaires) |
| **Stockage des images en production** | disque local uniquement ; à brancher sur Supabase Storage ou S3 avant d'héberger en « serverless » |
| **Certificats des domaines personnels** | vérification DNS faite ; l'ajout du domaine chez l'hébergeur (et donc le HTTPS) reste manuel |
| **Moteur avancé** (génération plus poussée, sur mesure) | interface seulement (`src/engine/advanced`) |
| Invitations d'équipe | les rôles propriétaire/éditeur/lecteur existent en base et sont contrôlés, mais aucun écran d'invitation |
| Résiliation d'abonnement en libre-service | via le support ou Stripe ; pas de portail client |
| Export des données personnelles en libre-service | sur demande au support |
| Historique des conversations avec l'assistant | non conservé (seules les demandes sont journalisées dans « Générations ») |
| Panier et paiement sur les sites des clients | le modèle e-commerce est une vitrine (produits, prix, contact) ; pas de commande en ligne |
| Limiteur de débit partagé entre plusieurs serveurs | en mémoire par instance |
| Fichier de verrouillage des dépendances (`package-lock.json`) | généré par la première CI (disponible dans ses rapports) : à ajouter au dépôt |
| Interface de la plateforme en anglais | sites générés en français ou en anglais ; plateforme en français |

## 5. Limites connues

- Deux générations lancées exactement en même temps par le même espace peuvent dépasser le solde de crédits d'une génération (vérification puis débit non atomiques). Les limites de débit rendent ce cas rare.
- L'aperçu d'une ancienne version ne conserve pas la version lorsqu'on navigue entre ses pages (les liens ramènent au brouillon).
- Le temps de génération avec une vraie IA n'a **pas encore été mesuré** : voir docs/PERFORMANCE.md pour le protocole.
