import type { Metadata } from "next";
import Link from "next/link";
import { DeleteProject } from "@/components/dashboard/actions";
import { Badge, Card } from "@/components/ui";
import { SECTORS_BY_ID } from "@/templates";
import { appContext } from "@/server/context";
import { getRepo } from "@/server/db";
import { workspacePlan } from "@/server/services/billing";
import { siteBaseUrl } from "@/server/services/seo";

export const metadata: Metadata = { title: "Mes sites" };

export default async function SitesPage() {
  const { workspace } = await appContext("/app/sites");
  const repo = await getRepo();
  const [projects, plan] = await Promise.all([repo.listProjects(workspace.id), workspacePlan(workspace.id)]);
  const publications = await Promise.all(projects.map((p) => repo.getPublication(p.id)));
  const fmt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" });

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-semibold tracking-tight">Mes sites</h1>
          <p className="text-muted">
            {projects.length} / {plan.limits.projects} site{plan.limits.projects > 1 ? "s" : ""} avec l&apos;offre {plan.name}
          </p>
        </div>
        {projects.length < plan.limits.projects ? (
          <Link href="/app/nouveau" className="rounded-xl bg-indigo px-4 py-2.5 font-semibold text-white">
            Créer un site
          </Link>
        ) : (
          <Link href="/app/abonnement" className="rounded-xl border border-line bg-white px-4 py-2.5 font-semibold">
            Changer d&apos;offre pour créer plus de sites
          </Link>
        )}
      </div>
      {projects.length === 0 ? (
        <Card className="p-6 text-muted">Aucun site pour l&apos;instant.</Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {projects.map((p, i) => {
            const pub = publications[i];
            const live = pub?.status === "live";
            return (
              <li key={p.id}>
                <Card className="flex flex-col gap-3 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-semibold">{p.name}</h2>
                      <p className="text-sm text-muted">
                        {SECTORS_BY_ID[p.sector as keyof typeof SECTORS_BY_ID]?.label ?? p.sector} · {p.config.pages.length} page{p.config.pages.length > 1 ? "s" : ""} · modifié le {fmt.format(p.updatedAt)}
                      </p>
                    </div>
                    {live ? <Badge tone="success">En ligne</Badge> : pub?.status === "failed" ? <Badge tone="danger">Échec de publication</Badge> : <Badge>Brouillon</Badge>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/app/atelier/${p.id}`} className="rounded-xl bg-indigo px-3 py-2 text-sm font-semibold text-white">
                      Modifier
                    </Link>
                    <Link href={`/app/atelier/${p.id}/apercu`} className="rounded-xl border border-line px-3 py-2 text-sm font-semibold">
                      Aperçu privé
                    </Link>
                    {live && pub && (
                      <a href={siteBaseUrl({ subdomain: pub.subdomain })} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-line px-3 py-2 text-sm font-semibold">
                        Voir en ligne
                      </a>
                    )}
                    <Link href={`/app/boutique/${p.id}`} className="rounded-xl border border-line px-3 py-2 text-sm font-semibold">
                      Boutique
                    </Link>
                    <Link href={`/app/messages?site=${p.id}`} className="rounded-xl px-3 py-2 text-sm font-semibold text-indigo">
                      Messages
                    </Link>
                    <div className="ml-auto">
                      <DeleteProject id={p.id} name={p.name} />
                    </div>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
