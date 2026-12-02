# Temps de génération : protocole de mesure

L'objectif est un **premier aperçu en moins de 120 secondes**. Ce document dit comment le mesurer ; il ne donne volontairement aucun chiffre qui n'aurait pas été mesuré.

## Ce qui est mesuré

Pour chaque génération, le serveur enregistre (table `generation_jobs.metrics`) :

- `firstEventMs` : délai avant la première étape affichée ;
- `firstPreviewMs` : délai avant le **premier aperçu complet** (modèle sectoriel, sans attendre l'IA de rédaction) ;
- `completeMs` : délai avant le site final (textes rédigés et vérifiés) ;
- les appels IA (modèle, jetons, latence, secours utilisé) et le coût si `AI_PRICING` est renseigné.

L'administration affiche la médiane (P50), le 95e centile (P95) et la part des générations sous 120 s, sur 30 jours.

## Pourquoi le premier aperçu est rapide

L'aperçu ne dépend pas du modèle de langage : il est composé à partir du modèle sectoriel dès l'analyse terminée. L'analyse utilise d'abord une heuristique locale. L'IA intervient ensuite pour réécrire les textes, page par page et en parallèle, avec un délai maximal par appel (45 s) au-delà duquel le texte du modèle est conservé (génération marquée « dégradée »).

## Mesurer

1. **Plateforme seule** (sans IA) : `npm run perf:express -- 20`. Exécuté à chaque passage de la CI ; ne dit rien du temps réel avec une IA.
2. **Avec le vrai fournisseur** : définir `AI_PROVIDER`, la clé et les modèles, puis `npm run perf:express -- 20` (coûte 20 générations). Le rapport `perf-report.json` contient chaque mesure.
3. **En conditions réelles** : après déploiement, lire P50 / P95 dans Administration → Vue d'ensemble. C'est la seule mesure qui inclut le réseau des utilisateurs.

## Règles

- Annoncer uniquement des valeurs mesurées, avec la date, le fournisseur, les modèles et le nombre d'essais.
- Ne jamais réduire les vérifications (schéma, garde-fous, contraste) pour gagner du temps.
- Si le P95 dépasse 120 s : réduire le nombre de pages composées d'emblée, choisir un modèle plus rapide pour la rédaction (`AI_MODEL_STANDARD`), ou abaisser le délai maximal par appel.
