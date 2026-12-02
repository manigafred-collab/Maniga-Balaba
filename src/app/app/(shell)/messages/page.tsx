import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui";
import { cn } from "@/lib/cn";
import { appContext } from "@/server/context";
import { getRepo } from "@/server/db";

export const metadata: Metadata = { title: "Messages reçus" };

/** Messages envoyés par les visiteurs via le formulaire de contact des sites publiés. */
export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ site?: string }> }) {
  const { workspace } = await appContext("/app/messages");
  const { site } = await searchParams;
  const repo = await getRepo();
  const projects = await repo.listProjects(workspace.id);
  // Seuls les sites de l'espace de l'utilisateur sont lus.
  const selected = projects.filter((p) => !site || p.id === site);
  const lists = await Promise.all(selected.map(async (p) => (await repo.listSubmissions(p.id)).map((m) => ({ ...m, projectName: p.name }))));
  const messages = lists.flat().sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const fmt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" });

  return (
    <>
      <h1 className="font-display text-4xl font-semibold tracking-tight">Messages reçus</h1>
      {projects.length > 1 && (
        <nav aria-label="Filtrer par site" className="flex flex-wrap gap-2">
          <Link href="/app/messages" className={cn("rounded-full border px-3 py-1.5 text-sm", !site ? "border-indigo bg-indigo-soft font-semibold text-indigo" : "border-line bg-white")}>
            Tous les sites
          </Link>
          {projects.map((p) => (
            <Link key={p.id} href={`/app/messages?site=${p.id}`} className={cn("rounded-full border px-3 py-1.5 text-sm", site === p.id ? "border-indigo bg-indigo-soft font-semibold text-indigo" : "border-line bg-white")}>
              {p.name}
            </Link>
          ))}
        </nav>
      )}
      {messages.length === 0 ? (
        <Card className="p-6 text-muted">Aucun message pour l&apos;instant. Les messages envoyés depuis le formulaire de contact de vos sites publiés apparaîtront ici et vous seront transmis par e-mail.</Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {messages.map((m) => (
            <li key={m.id}>
              <Card className="flex flex-col gap-2 p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-semibold">
                    {m.name} <span className="font-normal text-muted">· {m.reply}</span>
                  </p>
                  <p className="text-sm text-muted">
                    {m.projectName} · {fmt.format(m.createdAt)}
                  </p>
                </div>
                <p className="whitespace-pre-line text-[15px]">{m.message}</p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
