import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, parseJson } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { createManualOrder, listOrdersForUser, orderFilterSchema } from "@/server/services/orders";

type Ctx = { params: Promise<{ projectId: string }> };

export const GET = handle(async (request: Request, { params }: Ctx) => {
  const { projectId } = await params;
  const { user } = await requireUser();
  const filter = orderFilterSchema.parse(Object.fromEntries(new URL(request.url).searchParams));
  return NextResponse.json(await listOrdersForUser(user, projectId, filter));
});

/** Commande saisie à la main par la boutique. */
export const POST = handle(async (request: Request, { params }: Ctx) => {
  assertSameOrigin(request);
  const { projectId } = await params;
  const { user } = await requireUser();
  return NextResponse.json({ order: await createManualOrder(user, projectId, await parseJson(request, z.unknown())) }, { status: 201 });
});
