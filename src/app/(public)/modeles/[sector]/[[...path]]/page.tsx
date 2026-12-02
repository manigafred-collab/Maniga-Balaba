import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteRenderer } from "@/renderer/SiteRenderer";
import { SECTOR_IDS, type SectorId } from "@/site/constants";
import { findPage } from "@/site/schema";
import { demoSite, SECTORS_BY_ID } from "@/templates";

type Props = { params: Promise<{ sector: string; path?: string[] }>; searchParams: Promise<{ variante?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { sector } = await params;
  const spec = SECTORS_BY_ID[sector as SectorId];
  return spec ? { title: `Modèle ${spec.label}` } : {};
}

export default async function TemplateDemoPage({ params, searchParams }: Props) {
  const { sector, path } = await params;
  const { variante } = await searchParams;
  if (!SECTOR_IDS.includes(sector as SectorId)) notFound();
  const variant = Math.min(2, Math.max(0, Number(variante ?? 0) || 0));
  const site = demoSite(sector as SectorId, variant);
  const page = findPage(site, (path ?? []).join("/"));
  if (!page) notFound();
  const spec = SECTORS_BY_ID[sector as SectorId];

  return (
    <div>
      <div className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
          <p>
            <Link href="/modeles" className="text-muted hover:text-ink">Modèles</Link> / <span className="font-semibold">{spec.label}</span> · site de démonstration
          </p>
          <div className="flex items-center gap-2">
            {[0, 1, 2].map((v) => (
              <Link
                key={v}
                href={`/modeles/${sector}?variante=${v}`}
                aria-current={v === variant ? "true" : undefined}
                className={`rounded-lg px-3 py-1.5 ${v === variant ? "bg-ink text-white" : "border border-line"}`}
              >
                Variante {v + 1}
              </Link>
            ))}
            <Link href={`/inscription?suite=${encodeURIComponent(`/app/nouveau?secteur=${sector}`)}`} className="rounded-lg bg-indigo px-3 py-1.5 font-semibold text-white">
              Utiliser ce modèle
            </Link>
          </div>
        </div>
      </div>
      <SiteRenderer site={site} page={page} basePath={`/modeles/${sector}`} />
    </div>
  );
}
