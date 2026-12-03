import Link from "next/link";
import { BoutiqueTabs } from "@/components/boutique/Tabs";
import { Alert, Badge } from "@/components/ui";
import { boutiqueContext } from "@/server/boutique-context";

export default async function BoutiqueLayout({ children, params }: { children: React.ReactNode; params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const { project, siteUrl, live, readOnly } = await boutiqueContext(projectId);
  const base = `/app/boutique/${project.id}`;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted">
            <Link href="/app/boutique" className="hover:underline">
              Boutiques
            </Link>{" "}
            /
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight">{project.name}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {live ? <Badge tone="success">En ligne</Badge> : <Badge>Non publiée</Badge>}
          {readOnly && <Badge tone="indigo">Lecture seule</Badge>}
          <Link href={`/app/atelier/${project.id}`} className="rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold">
            Modifier le site
          </Link>
          {siteUrl && (
            <a href={siteUrl} target="_blank" rel="noopener noreferrer" className="rounded-xl bg-indigo px-3 py-2 text-sm font-semibold text-white">
              Voir la boutique
            </a>
          )}
        </div>
      </div>
      <BoutiqueTabs base={base} />
      {!live && (
        <Alert tone="info">
          Les visiteurs ne peuvent commander qu&apos;une fois le site publié. Publiez-le depuis l&apos;atelier (onglet « Publier »).
        </Alert>
      )}
      {children}
    </div>
  );
}
