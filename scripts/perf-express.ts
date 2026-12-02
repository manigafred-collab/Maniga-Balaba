import { writeFile } from "node:fs/promises";
import { aiClientFromEnv } from "@/ai/client";
import { runExpress } from "@/engine/express/pipeline";
import { percentile } from "@/server/services/stats";

// Mesure du moteur Express hors interface : N générations, P50 / P95 du premier
// aperçu et du site complet. Avec des clés d'IA dans l'environnement, mesure le
// vrai fournisseur (coûte des appels) ; sans clé, mesure la plateforme seule (simulée).
// Utilisation : npm run perf:express -- 20

const PROMPTS = [
  "Restaurant de poisson braisé à Dakar, ouvert le soir",
  "Cabinet d'avocats en droit des affaires à Abidjan",
  "Salon de coiffure afro à Lomé, tresses et soins naturels",
  "Agence immobilière à Douala, location et vente",
  "École de formation en informatique à Cotonou",
  "Boutique en ligne de wax et d'accessoires",
  "Garage automobile, entretien et diagnostic, à Ouagadougou",
  "Hôtel de 20 chambres au bord de la lagune à Grand-Bassam",
  "Agence de voyage spécialisée dans les circuits au Sénégal",
  "Association d'aide aux jeunes entrepreneurs à Bamako",
];

async function main() {
  const runs = Math.max(1, Math.min(200, Number(process.argv[2]) || 10));
  const ai = aiClientFromEnv();
  const results: { prompt: string; firstPreviewMs: number; completeMs: number; degraded: boolean; costUsd: number | null }[] = [];
  console.log(`Fournisseur : ${ai.isSimulated ? "simulation (aucune clé)" : ai.config.provider} · ${runs} génération(s)`);
  for (let i = 0; i < runs; i++) {
    const prompt = PROMPTS[i % PROMPTS.length];
    const { metrics } = await runExpress({ prompt }, ai);
    results.push({ prompt, firstPreviewMs: metrics.firstPreviewMs, completeMs: metrics.completeMs, degraded: metrics.degraded, costUsd: metrics.costUsd });
    console.log(`${String(i + 1).padStart(3)}  aperçu ${(metrics.firstPreviewMs / 1000).toFixed(2)} s  complet ${(metrics.completeMs / 1000).toFixed(2)} s${metrics.degraded ? "  (secours)" : ""}`);
  }
  const first = results.map((r) => r.firstPreviewMs);
  const complete = results.map((r) => r.completeMs);
  const summary = {
    measuredAt: new Date().toISOString(),
    provider: ai.isSimulated ? "simulation" : ai.config.provider,
    models: ai.config.models,
    runs,
    firstPreviewP50Ms: percentile(first, 50),
    firstPreviewP95Ms: percentile(first, 95),
    completeP50Ms: percentile(complete, 50),
    completeP95Ms: percentile(complete, 95),
    under120s: complete.filter((ms) => ms < 120_000).length / complete.length,
    degraded: results.filter((r) => r.degraded).length,
    note: ai.isSimulated ? "Mesure SANS modèle de langage : elle ne dit rien du temps réel avec une IA." : "Mesure avec le fournisseur configuré, depuis la machine qui exécute le script.",
    results,
  };
  await writeFile("perf-report.json", JSON.stringify(summary, null, 2));
  console.log(`\nPremier aperçu  P50 ${(summary.firstPreviewP50Ms! / 1000).toFixed(2)} s · P95 ${(summary.firstPreviewP95Ms! / 1000).toFixed(2)} s`);
  console.log(`Site complet    P50 ${(summary.completeP50Ms! / 1000).toFixed(2)} s · P95 ${(summary.completeP95Ms! / 1000).toFixed(2)} s`);
  console.log(`Sous 120 s : ${Math.round(summary.under120s * 100)} % · ${summary.note}`);
  console.log("Rapport détaillé : perf-report.json");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
