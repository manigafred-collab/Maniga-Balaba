import { NextResponse } from "next/server";
import { assertSameOrigin, handle } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { duplicateProduct } from "@/server/services/store";

export const POST = handle(async (request: Request, { params }: { params: Promise<{ projectId: string; productId: string }> }) => {
  assertSameOrigin(request);
  const { projectId, productId } = await params;
  const { user } = await requireUser();
  return NextResponse.json({ product: await duplicateProduct(user, projectId, productId) }, { status: 201 });
});
