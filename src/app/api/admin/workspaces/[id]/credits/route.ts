import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, parseJson, HttpError } from "@/lib/http";
import { requireStaff } from "@/server/auth/guard";
import { getRepo } from "@/server/db";
import { audit } from "@/server/services/audit";

/** Ajustement de crédits, journalisé avec son motif. Administrateurs uniquement. */
export const POST = handle(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  assertSameOrigin(request);
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, "Introuvable.");
  const admin = await requireStaff(true);
  const { delta, note } = await parseJson(request, z.object({ delta: z.number().int().min(-10_000).max(10_000).refine((v) => v !== 0, "Montant nul"), note: z.string().trim().min(3).max(200) }));
  const repo = await getRepo();
  await repo.addCreditEntry({ workspaceId: id, delta, reason: "adjustment", ref: `admin:${randomUUID()}` });
  await audit({ action: "admin.credits_adjusted", targetType: "workspace", targetId: id, workspaceId: id, userId: admin.id, meta: { delta, note } });
  return NextResponse.json({ ok: true });
});
