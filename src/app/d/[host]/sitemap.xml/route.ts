import { normalizeHostname, resolvePublishedSite } from "@/server/services/publishing";
import { getRepo } from "@/server/db";
import { sitemapXml } from "@/server/services/seo";

export async function GET(_request: Request, { params }: { params: Promise<{ host: string }> }) {
  const { host } = await params;
  const hostname = normalizeHostname(decodeURIComponent(host));
  const published = await resolvePublishedSite({ hostname });
  if (!published) return new Response("Introuvable", { status: 404 });
  const products = await (await getRepo()).listProducts(published.projectId, { activeOnly: true });
  return new Response(sitemapXml(published.site, { hostname }, published.updatedAt, products), { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}
