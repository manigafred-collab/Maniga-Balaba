import type { Metadata } from "next";
import { Badge, Card } from "@/components/ui";
import { appContext } from "@/server/context";
import { getRepo } from "@/server/db";
import { generationStats } from "@/server/services/stats";

export const metadata: Metadata = { title: "Historique des générations" };

const seconds = (ms: number | null | undefined) => (typeof ms === "number" ? `${(ms / 1000).toFixed(1)} s` : "—");

export default async function GenerationsPage() {
  const { workspace } = await appContext("/app/generations");
  const repo = await getRepo();
  const jobs = await repo.listJobs({ workspaceId: workspace.id, limit: 100 });
  const stats = generationStats(jobs);
  const fmt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" });

  return (
    <>
      <h1 className="font-display text-4xl font-semibold tracking-tight">Historique des générations</h1>
      <p className="text-muted">Temps mesurés sur vos générations Express (les 100 dernières demandes). Ils dépendent du fournisseur d&apos;IA et de sa charge.</p>
      <section aria-label="Mesures" className="grid gap-4 sm:grid-cols-4">
        {[
          ["Générations réussies", String(stats.succeeded)],
          ["Premier aperçu (médiane)", seconds(stats.firstPreviewP50)],
          ["Site complet (médiane)", seconds(stats.completeP50)],
          ["Site complet (P95)", seconds(stats.completeP95)],
        ].map(([label, value]) => (
          <Card key={label} className="flex flex-col gap-1 p-5">
            <span className="text-sm text-muted">{label}</span>
            <span className="font-display text-2xl font-semibold">{value}</span>
          </Card>
        ))}
      </section>
      {jobs.length === 0 ? (
        <Card className="p-6 text-muted">Aucune demande pour l&apos;instant.</Card>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-line text-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Date</th>
                <th scope="col" className="px-4 py-3 font-semibold">Type</th>
                <th scope="col" className="px-4 py-3 font-semibold">Demande</th>
                <th scope="col" className="px-4 py-3 font-semibold">Statut</th>
                <th scope="col" className="px-4 py-3 font-semibold">Durée</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {jobs.map((j) => (
                <tr key={j.id}>
                  <td className="whitespace-nowrap px-4 py-3 text-muted">{fmt.format(j.createdAt)}</td>
                  <td className="px-4 py-3">{j.kind === "express" ? "Génération" : "Assistant"}</td>
                  <td className="max-w-sm truncate px-4 py-3" title={j.prompt}>{j.prompt}</td>
                  <td className="px-4 py-3">
                    {j.status === "succeeded" ? <Badge tone="success">Réussie</Badge> : j.status === "failed" ? <Badge tone="danger" title={j.error ?? undefined}>Échec</Badge> : <Badge tone="warning">En cours</Badge>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 tabular-nums">{seconds(j.metrics?.completeMs ?? (j.finishedAt ? j.finishedAt.getTime() - j.createdAt.getTime() : null))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
