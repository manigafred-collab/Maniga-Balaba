import { clientIp } from "@/lib/http";
import { recordVisit } from "@/server/services/orders";

/** Compteur de visites (balise envoyée par la page) : aucune donnée personnelle conservée. */
export async function POST(request: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  try {
    await recordVisit(projectId, { ip: clientIp(request), userAgent: request.headers.get("user-agent") ?? "" });
  } catch (error) {
    console.error("[visites] échec", error instanceof Error ? error.message : error);
  }
  return new Response(null, { status: 204 });
}
