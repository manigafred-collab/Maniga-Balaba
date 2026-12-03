import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, parseJson } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { reorderProducts } from "@/server/services/store";

export const PUT = handle(async (request: Request, { params }: { params: Promise<{ projectId: string }> }) => {
  assertSameOrigin(request);
  const { projectId } = await params;
  const { user } = await requireUser();
  const { ids } = await parseJson(request, z.object({ ids: z.array(z.string().uuid()).max(10_000) }));
  await reorderProducts(user, projectId, ids);
  return NextResponse.json({ ok: true });
});
