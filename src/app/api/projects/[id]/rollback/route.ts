import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, clientIp, handle, parseJson } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { rollbackPublication } from "@/server/services/publishing";

export const POST = handle(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  assertSameOrigin(request);
  const { id } = await params;
  const { user } = await requireUser();
  const { versionId } = await parseJson(request, z.object({ versionId: z.string().uuid() }));
  await rollbackPublication(user, id, versionId, clientIp(request));
  return NextResponse.json({ ok: true });
});
