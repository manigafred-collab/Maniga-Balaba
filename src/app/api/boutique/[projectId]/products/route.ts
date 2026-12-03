import { NextResponse } from "next/server";
import { assertSameOrigin, handle, parseJson } from "@/lib/http";
import { z } from "zod";
import { requireUser } from "@/server/auth/guard";
import { createProduct, listProductsForUser } from "@/server/services/store";

type Ctx = { params: Promise<{ projectId: string }> };

export const GET = handle(async (_request: Request, { params }: Ctx) => {
  const { projectId } = await params;
  const { user } = await requireUser();
  return NextResponse.json({ products: await listProductsForUser(user, projectId) });
});

export const POST = handle(async (request: Request, { params }: Ctx) => {
  assertSameOrigin(request);
  const { projectId } = await params;
  const { user } = await requireUser();
  const body = await parseJson(request, z.unknown(), 100_000);
  return NextResponse.json({ product: await createProduct(user, projectId, body) }, { status: 201 });
});
