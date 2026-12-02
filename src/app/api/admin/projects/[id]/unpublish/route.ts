import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, clientIp, handle, HttpError, parseJson } from "@/lib/http";
import { requireStaff } from "@/server/auth/guard";
import { getRepo } from "@/server/db";
import { audit } from "@/server/services/audit";

/** Modération : retire un site de la ligne (le contenu du client est conservé). */
export const POST = handle(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  assertSameOrigin(request);
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, "Introuvable.");
  const staff = await requireStaff();
  const { reason } = await parseJson(request, z.object({ reason: z.string().trim().min(3, "Indiquez le motif.").max(300) }));
  const repo = await getRepo();
  const publication = await repo.getPublication(id);
  if (!publication || publication.status !== "live") throw new HttpError(400, "Ce site n'est pas en ligne.");
  await repo.setPublicationStatus(id, "unpublished", `Retiré par la modération : ${reason}`);
  await audit({ action: "admin.site_unpublished", targetType: "project", targetId: id, workspaceId: publication.workspaceId, userId: staff.id, ip: clientIp(request), meta: { reason } });
  return NextResponse.json({ ok: true });
});
