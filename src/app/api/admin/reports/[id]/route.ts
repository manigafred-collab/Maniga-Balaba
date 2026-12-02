import { NextResponse } from "next/server";
import { assertSameOrigin, handle, HttpError } from "@/lib/http";
import { requireStaff } from "@/server/auth/guard";
import { getRepo } from "@/server/db";
import { audit } from "@/server/services/audit";

/** Clôture d'un signalement. */
export const POST = handle(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  assertSameOrigin(request);
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, "Introuvable.");
  const staff = await requireStaff();
  const repo = await getRepo();
  await repo.closeReport(id);
  await audit({ action: "admin.report_closed", targetType: "report", targetId: id, userId: staff.id });
  return NextResponse.json({ ok: true });
});
