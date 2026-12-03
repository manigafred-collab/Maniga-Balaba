import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, parseJson } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { createDiscount, listDiscountsForUser } from "@/server/services/store";

type Ctx = { params: Promise<{ projectId: string }> };

export const GET = handle(async (_request: Request, { params }: Ctx) => {
  const { projectId } = await params;
  const { user } = await requireUser();
  return NextResponse.json({ discounts: await listDiscountsForUser(user, projectId) });
});

export const POST = handle(async (request: Request, { params }: Ctx) => {
  assertSameOrigin(request);
  const { projectId } = await params;
  const { user } = await requireUser();
  return NextResponse.json({ discount: await createDiscount(user, projectId, await parseJson(request, z.unknown())) }, { status: 201 });
});
