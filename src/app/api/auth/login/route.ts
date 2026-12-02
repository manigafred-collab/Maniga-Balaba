import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, clientIp, handle, parseJson } from "@/lib/http";
import { startSession } from "@/server/auth/session";
import { login } from "@/server/services/accounts";

const schema = z.object({ email: z.string().min(3).max(120), password: z.string().min(1).max(200) });

export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const body = await parseJson(request, schema);
  const user = await login({ ...body, ip: clientIp(request) });
  await startSession(user.id, request.headers.get("user-agent") ?? "");
  return NextResponse.json({ ok: true });
});
