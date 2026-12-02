import { NextResponse } from "next/server";
import { assertSameOrigin, handle } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { resendVerification } from "@/server/services/accounts";

export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const { user } = await requireUser();
  await resendVerification(user);
  return NextResponse.json({ ok: true });
});
