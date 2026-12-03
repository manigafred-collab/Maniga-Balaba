import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, parseJson } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { setTipsEmails } from "@/server/services/onboarding";

export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const { user } = await requireUser();
  const { enabled } = await parseJson(request, z.object({ enabled: z.boolean() }));
  await setTipsEmails(user, enabled);
  return NextResponse.json({ enabled });
});
