import { requireStaff } from "@/server/auth/guard";
import { getRepo } from "@/server/db";

export default async function AdminAudit() {
  await requireStaff();
  const repo = await getRepo();
  const entries = await repo.listAudit({ limit: 300 });
  const fmt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "medium" });
  return (
    <>
      <h1 className="font-display text-4xl font-semibold tracking-tight">Journal d&apos;audit</h1>
      <p className="text-sm text-muted">Connexions, publications, suppressions, paiements, actions d&apos;administration (300 dernières entrées).</p>
      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-line text-muted">
            <tr>
              {["Date", "Action", "Cible", "Utilisateur", "IP", "Détails"].map((h) => (
                <th key={h} scope="col" className="px-3 py-2.5 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {entries.map((e) => (
              <tr key={e.id}>
                <td className="whitespace-nowrap px-3 py-2 text-muted">{fmt.format(e.createdAt)}</td>
                <td className="px-3 py-2 font-mono text-xs">{e.action}</td>
                <td className="px-3 py-2 font-mono text-xs">
                  {e.targetType}:{e.targetId.slice(0, 8)}
                </td>
                <td className="px-3 py-2 font-mono text-xs">{e.userId?.slice(0, 8) ?? "—"}</td>
                <td className="px-3 py-2 font-mono text-xs">{e.ip || "—"}</td>
                <td className="max-w-xs truncate px-3 py-2 font-mono text-xs" title={JSON.stringify(e.meta)}>
                  {JSON.stringify(e.meta)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
