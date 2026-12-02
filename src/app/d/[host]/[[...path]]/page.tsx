import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { formStatusFrom, PublishedPage } from "@/components/site/PublishedPage";
import { normalizeHostname, pageFor, resolvePublishedSite } from "@/server/services/publishing";
import { publishedMetadata } from "@/server/services/seo";

type Props = { params: Promise<{ host: string; path?: string[] }>; searchParams: Promise<{ formulaire?: string }> };

const load = cache(async (host: string, path: string[] | undefined) => {
  const hostname = normalizeHostname(decodeURIComponent(host));
  const published = await resolvePublishedSite({ hostname });
  if (!published) return null;
  const page = pageFor(published.site, path);
  return page ? { ...published, page, hostname } : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { host, path } = await params;
  const data = await load(host, path);
  if (!data) return { title: "Site introuvable", robots: { index: false } };
  return publishedMetadata(data.site, data.page, { hostname: data.hostname });
}

/** Site publié sur un domaine personnel vérifié (réécrit par le proxy). */
export default async function PublishedDomainPage({ params, searchParams }: Props) {
  const { host, path } = await params;
  const data = await load(host, path);
  if (!data) notFound();
  return <PublishedPage site={data.site} page={data.page} projectId={data.projectId} siteKey={{ hostname: data.hostname }} basePath="" formStatus={formStatusFrom((await searchParams).formulaire)} />;
}
