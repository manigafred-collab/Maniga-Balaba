import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, parseJson } from "@/lib/http";
import { primaryWorkspace, requireUser } from "@/server/auth/guard";
import { createCheckout } from "@/server/services/payments";

export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const { user } = await requireUser();
  const { planId } = await parseJson(request, z.object({ planId: z.string().max(20) }));
  const workspace = await primaryWorkspace(user.id);
  return NextResponse.json(await createCheckout(user, workspace.id, planId));
});
