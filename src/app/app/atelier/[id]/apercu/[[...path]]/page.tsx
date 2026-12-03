import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HttpError } from "@/lib/http";
import { SiteRenderer } from "@/renderer/SiteRenderer";
import { findPage } from "@/site/schema";
import { requireProject } from "@/server/auth/guard";
import { appContext } from "@/server/context";
import { getVersionConfig } from "@/server/services/projects";
import { ProductView } from "@/renderer/product";
import { publicCatalog } from "@/server/services/store";

export const metadata: Metadata = { title: "Aperçu privé", robots: { index: false, follow: false } };

/** Aperçu privé, réservé aux membres de l'espace : brouillon enregistré ou version précise. */
export default async function PreviewPage({ params, searchParams }: { params: Promise<{ id: string; path?: string[] }>; searchParams: Promise<{ version?: string }> }) {
  const { id, path } = await params;
  const { version: versionId } = await searchParams;
  const { user } = await appContext(`/app/atelier/${id}/apercu`);
  const { project } = await requireProject(id, user.id, "viewer").catch((error) => {
    if (error instanceof HttpError && error.status === 404) notFound();
    throw error;
  });

  let site = project.config;
  let label = "Brouillon enregistré";
  if (versionId) {
    const version = await getVersionConfig(user, project.id, versionId).catch(() => null);
    if (!version) notFound();
    site = version.config;
    label = `Version n°${version.number} · ${version.label}`;
  }
  const catalog = await publicCatalog(project.id);
  const segments = (path ?? []).map(decodeURIComponent);
  const product = segments[0] === "produit" && segments.length === 2 ? catalog.products.find((p) => p.slug === segments[1]) : undefined;
  const home = findPage(site, "");
  const page = product && home ? { ...home, id: "__produit", slug: `produit/${product.slug}`, title: product.name, showInNav: false, sections: [] } : findPage(site, segments.join("/"));
  if (!page) notFound();
  const basePath = `/app/atelier/${project.id}/apercu`;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 bg-ink px-4 py-2 text-sm text-white">
        <span>
          <strong>Aperçu privé</strong> — {label}. Non visible du public.
        </span>
        <Link href={`/app/atelier/${project.id}`} className="font-semibold underline underline-offset-4">
          Retour à l&apos;atelier
        </Link>
      </div>
      <SiteRenderer site={site} page={page} basePath={basePath} catalog={catalog} main={product ? (ctx) => <ProductView ctx={ctx} product={product} related={[]} preview /> : undefined} />
    </>
  );
}
