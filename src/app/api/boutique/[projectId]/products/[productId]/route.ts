import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, parseJson } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { deleteProduct, getProductForUser, updateProduct } from "@/server/services/store";

type Ctx = { params: Promise<{ projectId: string; productId: string }> };

export const GET = handle(async (_request: Request, { params }: Ctx) => {
  const { projectId, productId } = await params;
  const { user } = await requireUser();
  return NextResponse.json({ product: await getProductForUser(user, projectId, productId) });
});

export const PUT = handle(async (request: Request, { params }: Ctx) => {
  assertSameOrigin(request);
  const { projectId, productId } = await params;
  const { user } = await requireUser();
  const body = await parseJson(request, z.unknown(), 100_000);
  return NextResponse.json({ product: await updateProduct(user, projectId, productId, body) });
});

export const DELETE = handle(async (request: Request, { params }: Ctx) => {
  assertSameOrigin(request);
  const { projectId, productId } = await params;
  const { user } = await requireUser();
  await deleteProduct(user, projectId, productId);
  return NextResponse.json({ ok: true });
});
