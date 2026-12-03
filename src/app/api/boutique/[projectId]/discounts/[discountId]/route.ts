import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, parseJson } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { deleteDiscount, updateDiscount } from "@/server/services/store";

type Ctx = { params: Promise<{ projectId: string; discountId: string }> };

export const PUT = handle(async (request: Request, { params }: Ctx) => {
  assertSameOrigin(request);
  const { projectId, discountId } = await params;
  const { user } = await requireUser();
  return NextResponse.json({ discount: await updateDiscount(user, projectId, discountId, await parseJson(request, z.unknown())) });
});

export const DELETE = handle(async (request: Request, { params }: Ctx) => {
  assertSameOrigin(request);
  const { projectId, discountId } = await params;
  const { user } = await requireUser();
  await deleteDiscount(user, projectId, discountId);
  return NextResponse.json({ ok: true });
});
