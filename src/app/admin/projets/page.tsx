import Link from "next/link";
import { UnpublishControl } from "@/components/admin/actions";
import { Badge, Card } from "@/components/ui";
import { requireStaff } from "@/server/auth/guard";
import { getRepo } from "@/server/db";
import { siteBaseUrl } from "@/server/services/seo";

const PAGE = 40;

export default async function AdminProjects({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireStaff();
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const repo = await getRepo();
  const { projects, total } = await repo.listAllProjects({ limit: PAGE, offset: (page - 1) * PAGE });
  const publications = await Promise.all(projects.map((p) => repo.getPublication(p.id)));
  const fmt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" });
  return (
    <>
      <h1 className="font-display text-4xl font-semibold tracking-tight">Projets et sites</h1>
      <p className="text-sm text-muted">{total} projet(s). Le contenu des brouillons reste privé : seuls les sites en ligne sont consultables.</p>
      <ul className="flex flex-col gap-2">
        {projects.map((p, i) => {
          const pub = publications[i];
          return (
            <li key={p.id}>
              <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="font-semibold">{p.name}</p>
                  <p className="text-sm text-muted">
                    {p.sector} · {p.config.pages.length} page(s) · modifié le {fmt.format(p.updatedAt)}
                    {pub?.error && ` · ${pub.error}`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {pub?.status === "live" ? <Badge tone="success">En ligne</Badge> : pub ? <Badge>{pub.status === "failed" ? "échec" : "dépublié"}</Badge> : <Badge>brouillon</Badge>}
                  {pub?.status === "live" && (
                    <>
                      <a href={siteBaseUrl({ subdomain: pub.subdomain })} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-indigo">
                        {pub.subdomain}
                      </a>
                      <UnpublishControl projectId={p.id} />
                    </>
                  )}
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
      <nav className="flex gap-3 text-sm" aria-label="Pagination">
        {page > 1 && <Link href={`?page=${page - 1}`}>← Précédents</Link>}
        {page * PAGE < total && <Link href={`?page=${page + 1}`}>Suivants →</Link>}
      </nav>
    </>
  );
}
