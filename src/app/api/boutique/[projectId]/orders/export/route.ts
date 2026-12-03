import { handle } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { exportOrdersCsv, orderFilterSchema } from "@/server/services/orders";

/** Export CSV des commandes (filtre de statut et recherche facultatifs). */
export const GET = handle(async (request: Request, { params }: { params: Promise<{ projectId: string }> }) => {
  const { projectId } = await params;
  const { user } = await requireUser();
  const filter = orderFilterSchema.parse(Object.fromEntries(new URL(request.url).searchParams));
  const { filename, csv } = await exportOrdersCsv(user, projectId, { status: filter.status, query: filter.query });
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
});
