import { resolvePublishedSite } from "@/server/services/publishing";
import { getRepo } from "@/server/db";
import { sitemapXml } from "@/server/services/seo";

export async function GET(_request: Request, { params }: { params: Promise<{ sub: string }> }) {
  const { sub } = await params;
  const published = /^[a-z0-9-]{1,63}$/.test(sub) ? await resolvePublishedSite({ subdomain: sub }) : null;
  if (!published) return new Response("Introuvable", { status: 404 });
  const products = await (await getRepo()).listProducts(published.projectId, { activeOnly: true });
  return new Response(sitemapXml(published.site, { subdomain: sub }, published.updatedAt, products), { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}
