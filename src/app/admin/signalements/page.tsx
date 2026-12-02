import { CloseReport } from "@/components/admin/actions";
import { Badge, Card } from "@/components/ui";
import { requireStaff } from "@/server/auth/guard";
import { getRepo } from "@/server/db";

export default async function AdminReports() {
  await requireStaff();
  const repo = await getRepo();
  const reports = await repo.listReports();
  const fmt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" });
  return (
    <>
      <h1 className="font-display text-4xl font-semibold tracking-tight">Signalements</h1>
      <p className="text-sm text-muted">Pour retirer un site de la ligne, utilisez « Projets et sites » : le motif est journalisé.</p>
      {reports.length === 0 ? (
        <Card className="p-6 text-muted">Aucun signalement.</Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {reports.map((r) => (
            <li key={r.id}>
              <Card className="flex flex-col gap-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">
                    {r.reason} {r.status === "open" ? <Badge tone="warning">ouvert</Badge> : <Badge>clos</Badge>}
                  </p>
                  <p className="text-sm text-muted">{fmt.format(r.createdAt)}</p>
                </div>
                <p className="break-all text-sm">{r.url}</p>
                {r.details && <p className="whitespace-pre-line text-sm text-muted">{r.details}</p>}
                {r.reporterEmail && <p className="text-xs text-muted">Signalé par {r.reporterEmail}</p>}
                {r.status === "open" && <CloseReport id={r.id} />}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
