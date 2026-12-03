import { NextResponse } from "next/server";
import { assertSameOrigin, handle } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { sendTestPush } from "@/server/services/push";

export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const { user } = await requireUser();
  return NextResponse.json({ sent: await sendTestPush(user) });
});
