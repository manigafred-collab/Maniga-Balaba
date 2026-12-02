import { normalizeHostname, resolvePublishedSite } from "@/server/services/publishing";
import { robotsTxt } from "@/server/services/seo";

export async function GET(_request: Request, { params }: { params: Promise<{ host: string }> }) {
  const { host } = await params;
  const hostname = normalizeHostname(decodeURIComponent(host));
  const published = await resolvePublishedSite({ hostname });
  if (!published) return new Response("User-agent: *\nDisallow: /\n", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  return new Response(robotsTxt({ hostname }), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}
