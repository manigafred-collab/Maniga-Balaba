import { NextResponse } from "next/server";
import { z } from "zod";
import { isPlanId } from "@/config/plans";
import { assertSameOrigin, handle, HttpError, parseJson } from "@/lib/http";
import { requireStaff } from "@/server/auth/guard";
import { getRepo } from "@/server/db";
import { audit } from "@/server/services/audit";

/** Attribution manuelle d'une offre (paiement hors ligne, geste commercial). Administrateurs uniquement. */
export const POST = handle(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  assertSameOrigin(request);
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, "Introuvable.");
  const admin = await requireStaff(true);
  const { planId, until } = await parseJson(request, z.object({ planId: z.string().max(20), until: z.string().date().optional() }));
  if (!isPlanId(planId)) throw new HttpError(400, "Offre inconnue.");
  const repo = await getRepo();
  await repo.upsertSubscription({
    workspaceId: id,
    planId,
    status: "active",
    provider: "manual",
    providerRef: null,
    currentPeriodEnd: until ? new Date(`${until}T23:59:59Z`) : null,
  });
  await audit({ action: "admin.plan_set", targetType: "workspace", targetId: id, workspaceId: id, userId: admin.id, meta: { planId, until: until ?? null } });
  return NextResponse.json({ ok: true });
});
