# Documentation technique

## Choix techniques (et pourquoi)

| Besoin | Choix | Raison |
| --- | --- | --- |
| Application web, API, rendu des sites | **Next.js 16** (App Router), React 19, TypeScript | un seul déploiement sert la plateforme et tous les sites publiés |
| Styles | Tailwind CSS v4 | thèmes des sites par variables CSS, requêtes de conteneur pour l'aperçu multi-écrans |
| Données | **PostgreSQL** (Supabase ou autre) via `postgres` | transactions, contraintes d'unicité (sous-domaines, numéros de version, crédits) |
| Validation | **Zod** | la même définition valide les sorties de l'IA, l'API et la base |
| IA | client maison sur `fetch` (Anthropic, OpenAI ou compatible) | pas de SDK supplémentaire ; routage des modèles par tâche, coûts, secours |
| E-mails | Resend (API HTTP) | une seule requête ; journal du serveur à défaut |
| Paiement carte | Stripe Checkout + notification signée | activation seulement après vérification de la signature |

Aucune autre dépendance n'a été ajoutée : pas d'ORM, pas de bibliothèque d'authentification, pas de file de tâches.

## Organisation du code

```
src/
  site/          schéma JSON d'un site (contrat central), couleurs et contraste, polices
  templates/     20 modèles sectoriels + composition d'un site à partir d'un modèle
  ai/            client IA (fournisseurs, secours, coûts), consignes système
  engine/
    express/     moteur Express : analyse → modèle → aperçu → textes → vérification
    claims.ts    garde-fou contre chiffres, distinctions et garanties inventés
    advanced/    moteur avancé : interface seulement (non implémenté)
  editor/        opérations d'édition validées, historique, compréhension locale, édition par IA
  renderer/      rendu des sites : uniquement des composants autorisés (dont la page produit)
  commerce/      boutique : monnaies (montants entiers), réglages, calcul des prix, catalogue public
  server/
    db/          contrat du dépôt + implémentations PostgreSQL et mémoire
    auth/        mots de passe, sessions, e-mails, contrôles d'accès
    services/    logique métier : comptes, projets, génération, publication, facturation, boutique, commandes, équipe…
    integrations/ Meta (API Conversions), Google Sheets, lecture sûre d'une page externe
  app/           pages et API (Next.js)
  components/    interface : site vitrine, espace client, atelier, administration
db/migrations/   schéma SQL
scripts/         migrations, mesure de performance
tests/           unitaires, intégration PostgreSQL, bout en bout (Playwright)
```

## Flux principaux

### Génération Express (`POST /api/generate`, réponse en flux SSE)

1. Contrôles : session, appartenance à l'espace, limite de débit, quota de sites, plafond IA journalier, crédits (débités avant, **rendus en cas d'échec**).
2. `analyzePrompt` : secteur, nom, ville, langue, coordonnées. Heuristique locale d'abord, IA rapide ensuite si utile.
3. `composeSite` : modèle sectoriel + palette + polices → site complet valide, **envoyé immédiatement comme premier aperçu**.
4. `rewritePage` : l'IA reçoit uniquement des textes indexés par chemin (jamais prix, liens, images, avis, chiffres clés) et renvoie des textes. Chaque réécriture est refusée si elle invente un chiffre, une distinction ou une garantie (`engine/claims.ts`). Pages traitées en parallèle, chacune affichée dès qu'elle est prête.
5. Vérification : schéma Zod complet, contraste corrigé, puis enregistrement du projet et de la version 1.
6. Mesures enregistrées : premier évènement, premier aperçu, site complet, coût (si tarifs connus), recours au secours.

En cas de réponse invalide de l'IA : une nouvelle tentative de réparation, puis **secours déterministe** (les textes du modèle). Le site reste toujours valide.

### Édition

- Toute modification passe par `applyOps` (`editor/operations.ts`) : opérations typées (texte, image, palette, polices, sections, pages, SEO…), appliquées sur une copie puis **validées par le schéma complet**. Un lot invalide n'est jamais appliqué partiellement.
- Chemins protégés contre `__proto__`/`constructor`, liens limités à `/…`, `#…`, `https://`, `mailto:`, `tel:`, images en `https://` ou `/uploads/`.
- L'assistant (`POST /api/projects/:id/chat`) renvoie une **proposition** (opérations + aperçu), jamais appliquée d'office. Les suppressions demandent une confirmation. Une proposition acceptée est enregistrée comme version.
- Enregistrement automatique (`PATCH /api/projects/:id`) avec `expectedUpdatedAt` : une modification concurrente renvoie 409 au lieu d'écraser.

### Rendu et publication

- `SiteRenderer` ne connaît que les types de section du schéma. Les textes sont échappés par React ; aucun HTML ni script fourni par l'utilisateur ou l'IA n'est injecté. Seule exception : les données structurées JSON-LD, générées par la plateforme et échappées.
- Publier fige la configuration dans une version (`publications.version_id`) : le brouillon peut évoluer sans changer le site en ligne.
- `src/proxy.ts` route par nom d'hôte : `x.<NEXT_PUBLIC_ROOT_DOMAIN>` → `/s/x`, domaine personnel vérifié → `/d/<hôte>`. Chaque site a son `sitemap.xml` et son `robots.txt`.

## Sécurité

- **Isolation** : toute donnée client est rattachée à un espace de travail ; chaque service appelle `requireProject` / `requireMembership` avant d'agir. Un projet d'un autre espace répond 404 (son existence n'est pas révélée). Testé en mémoire et sur PostgreSQL.
- **Authentification** : scrypt, jetons aléatoires dont seule l'empreinte SHA-256 est stockée, cookie `httpOnly`, `SameSite=Lax`, `Secure` en production ; vérification de l'origine sur toutes les requêtes qui modifient des données ; messages qui ne révèlent pas l'existence d'un compte.
- **Limites** : débit par IP et par compte (connexion, inscription, génération, assistant, formulaires), crédits par espace, plafond IA journalier global (`AI_DAILY_BUDGET_USD`, `AI_DAILY_CALL_LIMIT`).
- **Injection de consignes** : le texte client est transmis à l'IA comme donnée encadrée (balises neutralisées) ; la sortie est du JSON validé par schéma, jamais du code ; l'IA ne peut modifier que des champs texte autorisés.
- **Fichiers** : type vérifié par le contenu (PNG, JPEG, WebP, GIF), SVG refusé, 5 Mo maximum, quota de stockage par offre.
- **Boutiques** : montants recalculés par le serveur à partir des fiches (le prix envoyé par le navigateur est ignoré), commande, stock et code promo enregistrés dans une seule transaction, numéros de commande sans doublon (testé en parallèle sur PostgreSQL), pot de miel et limites de débit sur le formulaire public, export CSV protégé contre l'exécution de formules, jeton Meta chiffré (AES-256-GCM, `DATA_ENCRYPTION_KEY`) et jamais renvoyé au navigateur, données envoyées à Meta hachées (SHA-256), lien fournisseur lu sans accès au réseau interne (adresses privées refusées à chaque redirection, taille et durée bornées), visites comptées sans cookie ni adresse IP conservée.
- **Base Supabase** : sécurité au niveau des lignes activée sur toutes les tables, sans règle : l'API de données publique de Supabase n'en lit aucune ; l'application, propriétaire des tables, n'est pas concernée.
- **En-têtes** : CSP (scripts externes limités aux pixels Meta et TikTok et à Cloudflare Turnstile, aucun objet), `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS en production.
- **Secrets** : uniquement côté serveur ; seules les variables `NEXT_PUBLIC_*` (non secrètes) atteignent le navigateur.
- **Limite connue** : le limiteur de débit est en mémoire, donc propre à chaque instance du serveur. Avec plusieurs instances, prévoir un stockage partagé (Redis) — non implémenté.

## Données

Schéma : `db/migrations/0001_init.sql`, puis `0002_boutique.sql` (boutiques, produits, commandes, codes promo, visites, invitations). Points clés : suppressions logiques des projets, versions immuables numérotées par projet (verrou de ligne), registre des crédits à référence unique (idempotent), paiements à référence unique, journal d'audit.

Le dépôt en mémoire (`server/db/memory.ts`) respecte le même contrat ; il sert au développement et aux tests unitaires. **Il perd tout au redémarrage.**

## Tests

| Niveau | Où | Ce qui est couvert |
| --- | --- | --- |
| Unitaires | `tests/unit` | schéma, 20 modèles × 5 variantes (validité, contraste, absence d'avis/chiffres), moteur Express (ordre des évènements, secours, IA hostile), garde-fou des affirmations, opérations et historique, rendu SSR (échappement, un seul h1), sécurité (mots de passe, signatures Stripe, images, origine, domaines), SEO, statistiques |
| Services | `tests/shared/service-suite.ts` | génération et crédits, quotas, **isolation entre clients**, conflits d'enregistrement, versions, publication, domaines, formulaires, assistant — exécutés sur la mémoire **et** sur PostgreSQL |
| Intégration | `tests/integration` | la suite de services + le contrat du dépôt sur une vraie base PostgreSQL 16 |
| Bout en bout | `tests/e2e` | inscription → confirmation → génération → édition → annuler/rétablir → publication → visite ; isolation via l'API ; pages publiques sur ordinateur et mobile |
| Performance | `scripts/perf-express.ts` | P50 / P95 du moteur (voir PERFORMANCE.md) |

L'IA est simulée dans tous les tests automatiques : ils ne coûtent rien et ne dépendent pas d'un fournisseur.
