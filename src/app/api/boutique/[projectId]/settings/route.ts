import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, parseJson } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { getStoreForUser, updateStoreSettings } from "@/server/services/store";

type Ctx = { params: Promise<{ projectId: string }> };

export const GET = handle(async (_request: Request, { params }: Ctx) => {
  const { projectId } = await params;
  const { user } = await requireUser();
  const { settings, hasMetaCapiToken, role } = await getStoreForUser(user, projectId);
  return NextResponse.json({ settings, hasMetaCapiToken, role });
});

export const PUT = handle(async (request: Request, { params }: Ctx) => {
  assertSameOrigin(request);
  const { projectId } = await params;
  const { user } = await requireUser();
  const { settings } = await parseJson(request, z.object({ settings: z.unknown() }), 200_000);
  return NextResponse.json({ settings: await updateStoreSettings(user, projectId, settings) });
});
