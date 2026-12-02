import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui";
import { appContext } from "@/server/context";
import { getRepo } from "@/server/db";
import { usageSummary } from "@/server/services/billing";

export const metadata: Metadata = { title: "Consommation IA" };

const REASONS: Record<string, string> = {
  monthly_grant: "Crédits du mois",
  generation: "Génération de site",
  ai_edit: "Modification par l'assistant",
  purchase: "Achat de crédits",
  adjustment: "Ajustement",
  refund: "Crédits rendus (échec ou rien à modifier)",
};

export default async function UsagePage() {
  const { workspace } = await appContext("/app/consommation");
  const repo = await getRepo();
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000);
  const [usage, calls] = await Promise.all([usageSummary(workspace.id), repo.listAICalls({ workspaceId: workspace.id, since, limit: 1000 })]);
  const tokens = calls.reduce((s, c) => s + c.inputTokens + c.outputTokens, 0);
  const fmt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" });
  const nf = new Intl.NumberFormat("fr-FR");
  const storageMb = usage.storageBytes / 1024 / 1024;

  return (
    <>
      <h1 className="font-display text-4xl font-semibold tracking-tight">Consommation IA</h1>
      <section aria-label="Résumé" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Crédits disponibles", nf.format(usage.balance)],
          ["Dépensés ce mois-ci", nf.format(usage.spentThisMonth)],
          ["Remis chaque mois", nf.format(usage.plan.limits.monthlyCredits)],
          ["Stockage utilisé", `${storageMb.toFixed(1)} / ${nf.format(usage.plan.limits.storageMb)} Mo`],
        ].map(([label, value]) => (
          <Card key={label} className="flex flex-col gap-1 p-5">
            <span className="text-sm text-muted">{label}</span>
            <span className="font-display text-2xl font-semibold">{value}</span>
          </Card>
        ))}
      </section>
      <Card className="flex flex-col gap-2 p-5 text-sm">
        <p>
          Une génération de site coûte <strong>{usage.costs.expressGeneration} crédits</strong>, une proposition de l&apos;assistant <strong>{usage.costs.aiEdit} crédit</strong>. Les crédits sont rendus si
          la génération échoue ou si l&apos;assistant ne propose aucune modification. Chaque mois, votre solde est complété jusqu&apos;au niveau de votre offre.
        </p>
        <p className="text-muted">
          Appels au modèle sur 30 jours : {nf.format(calls.length)} · {nf.format(tokens)} jetons traités.{" "}
          <Link href="/app/abonnement" className="font-semibold text-indigo">
            Changer d&apos;offre
          </Link>
        </p>
      </Card>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Mouvements de crédits</h2>
        {usage.entries.length === 0 ? (
          <Card className="p-6 text-muted">Aucun mouvement.</Card>
        ) : (
          <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
            {usage.entries.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <span>
                  {REASONS[e.reason] ?? e.reason} <span className="text-muted">· {fmt.format(e.createdAt)}</span>
                </span>
                <span className={`font-semibold tabular-nums ${e.delta < 0 ? "" : "text-success"}`}>
                  {e.delta > 0 ? "+" : ""}
                  {e.delta}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
