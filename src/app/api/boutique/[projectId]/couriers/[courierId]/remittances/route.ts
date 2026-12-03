import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, parseJson } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { addRemittance } from "@/server/services/delivery";

/** Versement d'un livreur à la boutique (argent encaissé à la livraison). */
export const POST = handle(async (request: Request, { params }: { params: Promise<{ projectId: string; courierId: string }> }) => {
  assertSameOrigin(request);
  const { projectId, courierId } = await params;
  const { user } = await requireUser();
  return NextResponse.json({ remittance: await addRemittance(user, projectId, courierId, await parseJson(request, z.unknown())) }, { status: 201 });
});
