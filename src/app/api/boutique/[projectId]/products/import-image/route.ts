import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, HttpError, parseJson } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { importImage } from "@/server/services/product-ai";

/** Copie une photo du fournisseur dans le stockage de la boutique, après confirmation des droits. */
export const POST = handle(async (request: Request, { params }: { params: Promise<{ projectId: string }> }) => {
  assertSameOrigin(request);
  const { projectId } = await params;
  const { user } = await requireUser();
  const { url, rights } = await parseJson(request, z.object({ url: z.string().url().max(2000), rights: z.boolean() }));
  if (!rights) throw new HttpError(400, "Confirmez que vous avez le droit d'utiliser cette photo.");
  return NextResponse.json({ url: await importImage(user, projectId, url) });
});
