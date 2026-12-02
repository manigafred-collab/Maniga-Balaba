import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";
import { formStatusFrom, PublishedPage } from "@/components/site/PublishedPage";
import { pageFor, resolvePublishedSite } from "@/server/services/publishing";
import { publishedMetadata } from "@/server/services/seo";

type Props = { params: Promise<{ sub: string; path?: string[] }>; searchParams: Promise<{ formulaire?: string }> };

const load = cache(async (sub: string, path: string[] | undefined) => {
  if (!/^[a-z0-9-]{1,63}$/.test(sub)) return null;
  const published = await resolvePublishedSite({ subdomain: sub });
  if (!published) return null;
  const page = pageFor(published.site, path);
  return page ? { ...published, page } : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { sub, path } = await params;
  const data = await load(sub, path);
  if (!data) return { title: "Site introuvable", robots: { index: false } };
  return publishedMetadata(data.site, data.page, { subdomain: sub });
}

/** Site publié sur un sous-domaine (réécrit par le proxy) ou via /s/<sous-domaine>. */
export default async function PublishedSubdomainPage({ params, searchParams }: Props) {
  const { sub, path } = await params;
  const data = await load(sub, path);
  if (!data) notFound();
  // Servi sur son sous-domaine, le site a des liens à la racine ; sinon sous /s/<sous-domaine>.
  const host = ((await headers()).get("x-forwarded-host") ?? (await headers()).get("host") ?? "").split(":")[0];
  const basePath = host.startsWith(`${sub}.`) ? "" : `/s/${sub}`;
  return <PublishedPage site={data.site} page={data.page} projectId={data.projectId} siteKey={{ subdomain: sub }} basePath={basePath} formStatus={formStatusFrom((await searchParams).formulaire)} />;
}
