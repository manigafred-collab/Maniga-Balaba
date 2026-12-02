import { resolvePublishedSite } from "@/server/services/publishing";
import { robotsTxt } from "@/server/services/seo";

export async function GET(_request: Request, { params }: { params: Promise<{ sub: string }> }) {
  const { sub } = await params;
  const published = /^[a-z0-9-]{1,63}$/.test(sub) ? await resolvePublishedSite({ subdomain: sub }) : null;
  if (!published) return new Response("User-agent: *\nDisallow: /\n", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  return new Response(robotsTxt({ subdomain: sub }), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}
