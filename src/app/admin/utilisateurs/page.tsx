import Link from "next/link";
import { UserControls, WorkspaceControls } from "@/components/admin/actions";
import { Badge, Card } from "@/components/ui";
import { isAdmin, requireStaff } from "@/server/auth/guard";
import { getRepo } from "@/server/db";
import { workspacePlan } from "@/server/services/billing";

const PAGE = 30;

export default async function AdminUsers({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const staff = await requireStaff();
  const { q, page: pageParam } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);
  const repo = await getRepo();
  const { users, total } = await repo.listUsers({ query: q, limit: PAGE, offset: (page - 1) * PAGE });
  const details = await Promise.all(
    users.map(async (u) => {
      const ws = (await repo.listWorkspacesForUser(u.id))[0];
      if (!ws) return null;
      const [plan, balance, projects] = await Promise.all([workspacePlan(ws.id), repo.creditBalance(ws.id), repo.listProjects(ws.id)]);
      return { ws, plan, balance, projects: projects.length };
    }),
  );
  const fmt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short" });
  const canWrite = isAdmin(staff);

  return (
    <>
      <h1 className="font-display text-4xl font-semibold tracking-tight">Utilisateurs</h1>
      <form className="flex gap-2">
        <input name="q" defaultValue={q} placeholder="E-mail ou nom" aria-label="Rechercher" className="h-10 w-72 rounded-xl border border-line bg-white px-3 text-sm" />
        <button className="h-10 rounded-xl bg-indigo px-4 text-sm font-semibold text-white">Rechercher</button>
      </form>
      <p className="text-sm text-muted">{total} compte(s)</p>
      <ul className="flex flex-col gap-3">
        {users.map((u, i) => {
          const d = details[i];
          return (
            <li key={u.id}>
              <Card className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    {u.name} <span className="font-normal text-muted">{u.email}</span>
                    {u.platformRole !== "user" && <Badge tone="indigo">{u.platformRole}</Badge>}
                    {u.disabled && <Badge tone="danger">suspendu</Badge>}
                    {!u.emailVerifiedAt && <Badge tone="warning">e-mail non confirmé</Badge>}
                  </p>
                  <p className="text-sm text-muted">
                    Inscrit le {fmt.format(u.createdAt)}
                    {d && ` · offre ${d.plan.name} · ${d.balance} crédits · ${d.projects} site(s)`}
                  </p>
                </div>
                {u.id !== staff.id && (
                  <div className="flex flex-col gap-2">
                    <UserControls id={u.id} disabled={u.disabled} role={u.platformRole} canWrite={canWrite} emailVerified={!!u.emailVerifiedAt} />
                    {canWrite && d && <WorkspaceControls workspaceId={d.ws.id} planId={d.plan.id} />}
                  </div>
                )}
              </Card>
            </li>
          );
        })}
      </ul>
      <nav className="flex gap-3 text-sm" aria-label="Pagination">
        {page > 1 && <Link href={`?q=${encodeURIComponent(q ?? "")}&page=${page - 1}`}>← Précédents</Link>}
        {page * PAGE < total && <Link href={`?q=${encodeURIComponent(q ?? "")}&page=${page + 1}`}>Suivants →</Link>}
      </nav>
    </>
  );
}
