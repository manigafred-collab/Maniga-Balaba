import { normalizeHostname, resolvePublishedSite } from "@/server/services/publishing";
import { sitemapXml } from "@/server/services/seo";

export async function GET(_request: Request, { params }: { params: Promise<{ host: string }> }) {
  const { host } = await params;
  const hostname = normalizeHostname(decodeURIComponent(host));
  const published = await resolvePublishedSite({ hostname });
  if (!published) return new Response("Introuvable", { status: 404 });
  return new Response(sitemapXml(published.site, { hostname }, published.updatedAt), { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}
