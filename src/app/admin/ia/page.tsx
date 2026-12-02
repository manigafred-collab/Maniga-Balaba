import { Card } from "@/components/ui";
import { requireStaff } from "@/server/auth/guard";
import { getRepo } from "@/server/db";
import { budgetLimits, startOfUtcDay } from "@/server/services/ai-budget";
import { aiClient } from "@/server/services/generation";

export default async function AdminAI() {
  await requireStaff();
  const repo = await getRepo();
  const ai = aiClient();
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000);
  const [calls, today] = await Promise.all([repo.listAICalls({ since, limit: 10_000 }), repo.aiUsageSince(startOfUtcDay())]);
  const limits = budgetLimits();
  const byTask = new Map<string, { n: number; tokens: number; cost: number; costKnown: boolean; latency: number; fallbacks: number; errors: number }>();
  for (const c of calls) {
    const key = `${c.task} · ${c.model}`;
    const row = byTask.get(key) ?? { n: 0, tokens: 0, cost: 0, costKnown: true, latency: 0, fallbacks: 0, errors: 0 };
    row.n++;
    row.tokens += c.inputTokens + c.outputTokens;
    if (c.costUsd === null) row.costKnown = false;
    else row.cost += c.costUsd;
    row.latency += c.latencyMs;
    if (c.fallbackUsed) row.fallbacks++;
    if (!c.ok) row.errors++;
    byTask.set(key, row);
  }
  const nf = new Intl.NumberFormat("fr-FR");
  return (
    <>
      <h1 className="font-display text-4xl font-semibold tracking-tight">IA et coûts</h1>
      <Card className="grid gap-2 p-5 text-sm sm:grid-cols-[200px_1fr]">
        <span className="text-muted">Fournisseur</span>
        <span className="font-semibold">{ai.isSimulated ? "Simulation (aucune clé configurée)" : ai.config.provider}</span>
        <span className="text-muted">Modèles par tâche</span>
        <span>
          analyse : {ai.config.models.analyze} · rédaction : {ai.config.models.copy} · modification : {ai.config.models.edit}
        </span>
        <span className="text-muted">Tarifs renseignés</span>
        <span>{Object.keys(ai.config.pricing).length ? Object.keys(ai.config.pricing).join(", ") : "aucun : les coûts ne sont pas calculés (variable AI_PRICING)"}</span>
        <span className="text-muted">Plafond journalier</span>
        <span>
          {limits.dailyCalls ?? "aucun"} appels · {limits.dailyUsd === null ? "aucun montant" : `${limits.dailyUsd} $`} — aujourd&apos;hui : {today.calls} appels, {today.costUsd.toFixed(2)} $
        </span>
      </Card>
      <h2 className="text-lg font-semibold">30 derniers jours</h2>
      {byTask.size === 0 ? (
        <Card className="p-6 text-muted">Aucun appel enregistré.</Card>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-line text-muted">
              <tr>
                {["Tâche · modèle", "Appels", "Jetons", "Coût", "Latence moy.", "Secours", "Erreurs"].map((h) => (
                  <th key={h} scope="col" className="px-3 py-2.5 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {[...byTask.entries()].map(([key, r]) => (
                <tr key={key}>
                  <td className="px-3 py-2 font-medium">{key}</td>
                  <td className="px-3 py-2 tabular-nums">{nf.format(r.n)}</td>
                  <td className="px-3 py-2 tabular-nums">{nf.format(r.tokens)}</td>
                  <td className="px-3 py-2 tabular-nums">{r.costKnown ? `${r.cost.toFixed(3)} $` : "non calculé"}</td>
                  <td className="px-3 py-2 tabular-nums">{(r.latency / r.n / 1000).toFixed(1)} s</td>
                  <td className="px-3 py-2 tabular-nums">{r.fallbacks}</td>
                  <td className="px-3 py-2 tabular-nums">{r.errors}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
