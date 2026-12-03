import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, clientIp, handle, parseJson } from "@/lib/http";
import { deferAfterResponse } from "@/server/route-helpers";
import { placePublicOrder } from "@/server/services/orders";

/** Commande passée depuis un site publié (paiement à la livraison). */
export const POST = handle(async (request: Request, { params }: { params: Promise<{ projectId: string }> }) => {
  assertSameOrigin(request);
  const { projectId } = await params;
  const body = await parseJson(request, z.unknown(), 30_000);
  const result = await placePublicOrder(projectId, body, {
    ip: clientIp(request),
    userAgent: request.headers.get("user-agent") ?? "",
    defer: deferAfterResponse,
  });
  return NextResponse.json(result, { status: 201, headers: { "cache-control": "no-store" } });
});
