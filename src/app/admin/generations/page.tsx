import { Badge } from "@/components/ui";
import { requireStaff } from "@/server/auth/guard";
import { getRepo } from "@/server/db";

const s = (ms: number | null | undefined) => (typeof ms === "number" ? `${(ms / 1000).toFixed(1)} s` : "—");

export default async function AdminGenerations() {
  await requireStaff();
  const repo = await getRepo();
  const jobs = await repo.listJobs({ limit: 200 });
  const fmt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "medium" });
  return (
    <>
      <h1 className="font-display text-4xl font-semibold tracking-tight">Générations</h1>
      <p className="text-sm text-muted">200 dernières demandes, toutes entreprises confondues. Temps mesurés côté serveur.</p>
      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="border-b border-line text-muted">
            <tr>
              {["Date", "Type", "Demande", "Statut", "1er aperçu", "Complet", "Secteur", "Mode"].map((h) => (
                <th key={h} scope="col" className="px-3 py-2.5 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {jobs.map((j) => (
              <tr key={j.id}>
                <td className="whitespace-nowrap px-3 py-2 text-muted">{fmt.format(j.createdAt)}</td>
                <td className="px-3 py-2">{j.kind === "express" ? "Express" : "Assistant"}</td>
                <td className="max-w-xs truncate px-3 py-2" title={j.prompt}>
                  {j.prompt}
                </td>
                <td className="px-3 py-2">
                  {j.status === "succeeded" ? <Badge tone="success">ok</Badge> : j.status === "failed" ? <Badge tone="danger" title={j.error ?? ""}>échec</Badge> : <Badge tone="warning">en cours</Badge>}
                </td>
                <td className="px-3 py-2 tabular-nums">{s(j.metrics?.firstPreviewMs)}</td>
                <td className="px-3 py-2 tabular-nums">{s(j.metrics?.completeMs)}</td>
                <td className="px-3 py-2">{j.metrics?.sector ?? "—"}</td>
                <td className="px-3 py-2">{j.metrics?.simulated ? "simulé" : j.metrics ? "IA réelle" : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
