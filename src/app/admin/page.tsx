import { Card } from "@/components/ui";
import { getRepo } from "@/server/db";
import { budgetLimits, startOfUtcDay } from "@/server/services/ai-budget";
import { generationStats } from "@/server/services/stats";

const s = (ms: number | null) => (ms === null ? "—" : `${(ms / 1000).toFixed(1)} s`);
const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)} %`);

export default async function AdminHome() {
  const repo = await getRepo();
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000);
  const [users, projects, jobs, today, reports] = await Promise.all([
    repo.listUsers({ limit: 1, offset: 0 }),
    repo.listAllProjects({ limit: 1, offset: 0 }),
    repo.listJobs({ since, limit: 5000 }),
    repo.aiUsageSince(startOfUtcDay()),
    repo.listReports("open"),
  ]);
  const stats = generationStats(jobs);
  const limits = budgetLimits();
  const cards: [string, string, string?][] = [
    ["Utilisateurs", String(users.total)],
    ["Sites (non supprimés)", String(projects.total)],
    ["Signalements ouverts", String(reports.length)],
    ["Générations (30 j)", `${stats.succeeded} réussies / ${stats.total}`, `Taux de réussite ${pct(stats.successRate)}`],
    ["Premier aperçu P50 / P95", `${s(stats.firstPreviewP50)} / ${s(stats.firstPreviewP95)}`],
    ["Site complet P50 / P95", `${s(stats.completeP50)} / ${s(stats.completeP95)}`, `Sous 120 s : ${pct(stats.under120s)} · simulées : ${pct(stats.simulatedShare)}`],
    ["Coût moyen d'une génération", stats.succeeded === 0 ? "—" : stats.avgCostUsd === null ? "non calculé" : `${stats.avgCostUsd.toFixed(4)} $`, stats.succeeded === 0 ? "Aucune génération pour l'instant" : "Calculé si AI_PRICING est renseigné"],
    ["IA aujourd'hui (UTC)", `${today.calls} appels · ${today.costUsd.toFixed(2)} $`, `Plafonds : ${limits.dailyCalls ?? "aucun"} appels, ${limits.dailyUsd === null ? "aucun" : `${limits.dailyUsd} $`}`],
  ];
  return (
    <>
      <h1 className="font-display text-4xl font-semibold tracking-tight">Vue d&apos;ensemble</h1>
      <p className="text-muted">Mesures réelles enregistrées par la plateforme (30 derniers jours). Aucune valeur n&apos;est estimée.</p>
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(([label, value, hint]) => (
          <Card key={label} className="flex flex-col gap-1 p-5">
            <span className="text-sm text-muted">{label}</span>
            <span className="font-display text-xl font-semibold">{value}</span>
            {hint && <span className="text-xs text-muted">{hint}</span>}
          </Card>
        ))}
      </section>
    </>
  );
}
