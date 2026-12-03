import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, parseJson } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { courierBalances, createCourier } from "@/server/services/delivery";

type Ctx = { params: Promise<{ projectId: string }> };

export const GET = handle(async (_request: Request, { params }: Ctx) => {
  const { projectId } = await params;
  const { user } = await requireUser();
  return NextResponse.json(await courierBalances(user, projectId));
});

export const POST = handle(async (request: Request, { params }: Ctx) => {
  assertSameOrigin(request);
  const { projectId } = await params;
  const { user } = await requireUser();
  return NextResponse.json({ courier: await createCourier(user, projectId, await parseJson(request, z.unknown())) }, { status: 201 });
});
