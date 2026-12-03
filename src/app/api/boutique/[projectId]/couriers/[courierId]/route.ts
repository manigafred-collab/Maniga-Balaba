import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, parseJson } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { updateCourier } from "@/server/services/delivery";

export const PATCH = handle(async (request: Request, { params }: { params: Promise<{ projectId: string; courierId: string }> }) => {
  assertSameOrigin(request);
  const { projectId, courierId } = await params;
  const { user } = await requireUser();
  return NextResponse.json({ courier: await updateCourier(user, projectId, courierId, await parseJson(request, z.unknown())) });
});
