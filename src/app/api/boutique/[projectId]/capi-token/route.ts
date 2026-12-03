import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, parseJson } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { setMetaCapiToken } from "@/server/services/store";

/** Enregistre ou retire le jeton de l'API Conversions Meta (jamais renvoyé au navigateur). */
export const PUT = handle(async (request: Request, { params }: { params: Promise<{ projectId: string }> }) => {
  assertSameOrigin(request);
  const { projectId } = await params;
  const { user } = await requireUser();
  const { token } = await parseJson(request, z.object({ token: z.string().max(500).nullable() }));
  await setMetaCapiToken(user, projectId, token);
  return NextResponse.json({ ok: true, hasMetaCapiToken: Boolean(token?.trim()) });
});
