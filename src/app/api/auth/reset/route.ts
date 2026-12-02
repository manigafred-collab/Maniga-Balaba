import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, clientIp, handle, parseJson } from "@/lib/http";
import { resetPassword } from "@/server/services/accounts";

const schema = z.object({ token: z.string().min(10).max(200), password: z.string().min(1).max(200) });

export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const { token, password } = await parseJson(request, schema);
  await resetPassword(token, password, clientIp(request));
  return NextResponse.json({ ok: true });
});
