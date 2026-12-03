import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, clientIp, handle, parseJson } from "@/lib/http";
import { checkDiscount } from "@/server/services/orders";

/** Vérifie un code promo depuis le formulaire de commande. */
export const POST = handle(async (request: Request, { params }: { params: Promise<{ projectId: string }> }) => {
  assertSameOrigin(request);
  const { projectId } = await params;
  return NextResponse.json(await checkDiscount(projectId, await parseJson(request, z.unknown(), 2_000), clientIp(request)), { headers: { "cache-control": "no-store" } });
});
