# Batik — générateur de sites par IA

> « Batik » est un nom de travail : il se change avec la variable `NEXT_PUBLIC_PLATFORM_NAME`.

Plateforme SaaS qui crée le site d'une entreprise à partir d'une description, puis permet de le modifier sans code, de le publier sur un sous-domaine ou un domaine personnel, et de gérer offres, crédits et administration.

**État réel du projet : voir [docs/ETAT.md](docs/ETAT.md)** (ce qui fonctionne, ce qui est simulé, ce qui reste à faire, ce qui a été testé et comment).

## En bref

- **Moteur Express** : analyse de la demande → choix d'un des 20 modèles sectoriels → premier aperçu immédiat → rédaction des textes par l'IA page par page → vérifications. Le résultat est une configuration JSON validée, rendue uniquement avec des composants autorisés : aucun code produit par l'IA n'est exécuté.
- **Atelier** (3 panneaux) : assistant conversationnel (propositions en aperçu, à accepter ou annuler), aperçu ordinateur / tablette / téléphone, réglages (contenu, pages, style, infos, SEO, publication). Annuler / rétablir, enregistrement automatique avec détection des conflits, versions et restauration.
- **Publication** : sous-domaine, domaine personnel vérifié par DNS, dépublication, remise en ligne d'une version, plan du site et robots.txt par site.
- **Comptes et sécurité** : sessions par cookie httpOnly, mots de passe scrypt, isolation stricte par espace de travail vérifiée côté serveur, limites de débit, plafond de dépense IA, contrôle des images envoyées, politique de sécurité du contenu.
- **Offres** Gratuit / Starter / Pro / Business avec quotas et crédits ; **aucun prix n'est fixé dans le code**. Paiement par carte (Stripe, activé par notification signée) ; Mobile Money prévu mais non branché.
- **Administration** : utilisateurs, offres et crédits, projets et modération, générations (P50/P95), IA et coûts, signalements, journal d'audit.

## Démarrer sans rien installer sur votre ordinateur

1. Sur la page GitHub du dépôt : **Code → Codespaces → Create codespace on main**. L'environnement (Node 22) s'installe tout seul dans le navigateur.
2. Dans le terminal du Codespace : `npm run dev`, puis ouvrez l'aperçu du port 3000.
3. Sans aucune variable configurée, tout fonctionne en **mode simulé** (données en mémoire, IA simulée, e-mails dans le journal) et l'interface l'indique.

Pour une mise en ligne réelle (base de données, IA, e-mails, paiements, domaines) : [docs/EXPLOITATION.md](docs/EXPLOITATION.md). Aucune mise en production n'est faite automatiquement.

## Commandes

| Commande | Rôle |
| --- | --- |
| `npm run dev` | application en développement |
| `npm run build` / `npm start` | construction et démarrage en production |
| `npm run typecheck` | vérification des types |
| `npm test` | tests unitaires (dépôt en mémoire) |
| `npm run test:integration` | mêmes tests sur PostgreSQL (`DATABASE_URL` requis, sinon marqués « ignorés ») |
| `npm run test:e2e` | tests de bout en bout Playwright (après `npm run build`) |
| `npm run db:migrate` | applique les migrations SQL |
| `npm run perf:express -- 20` | mesure P50 / P95 du moteur Express |

Toutes ces vérifications tournent automatiquement sur GitHub Actions à chaque envoi (`.github/workflows/ci.yml`).

## Documentation

- [docs/ETAT.md](docs/ETAT.md) — état factuel du projet
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — documentation technique
- [docs/GUIDE_UTILISATEUR.md](docs/GUIDE_UTILISATEUR.md) — guide de l'utilisateur
- [docs/EXPLOITATION.md](docs/EXPLOITATION.md) — variables, déploiement, domaines, sauvegardes
- [docs/PERFORMANCE.md](docs/PERFORMANCE.md) — protocole de mesure du temps de génération
- [.env.example](.env.example) — toutes les variables d'environnement, commentées
