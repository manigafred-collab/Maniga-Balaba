import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formStatusFrom, PublishedPage } from "@/components/site/PublishedPage";
import { loadPublished } from "@/server/services/published";
import { normalizeHostname } from "@/server/services/publishing";
import { publishedMetadata } from "@/server/services/seo";

type Props = { params: Promise<{ host: string; path?: string[] }>; searchParams: Promise<{ formulaire?: string }> };

const load = (host: string, path: string[] | undefined) => loadPublished("hostname", normalizeHostname(decodeURIComponent(host)), (path ?? []).map(decodeURIComponent).join("/"));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { host, path } = await params;
  const data = await load(host, path);
  if (!data) return { title: "Site introuvable", robots: { index: false } };
  return publishedMetadata(data.site, data.page, { hostname: normalizeHostname(decodeURIComponent(host)) }, data.product?.images[0]);
}

/** Site publié sur un domaine personnel vérifié (réécrit par le proxy). */
export default async function PublishedDomainPage({ params, searchParams }: Props) {
  const { host, path } = await params;
  const data = await load(host, path);
  if (!data) notFound();
  return (
    <PublishedPage
      site={data.site}
      page={data.page}
      projectId={data.projectId}
      siteKey={{ hostname: normalizeHostname(decodeURIComponent(host)) }}
      basePath=""
      formStatus={formStatusFrom((await searchParams).formulaire)}
      catalog={data.catalog}
      product={data.product}
      related={data.related}
    />
  );
}
