import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, clientIp, handle, parseJson } from "@/lib/http";
import { startSession } from "@/server/auth/session";
import { assertHuman } from "@/server/auth/turnstile";
import { signup } from "@/server/services/accounts";

const schema = z.object({
  name: z.string().max(80).default(""),
  email: z.string().min(3).max(120),
  password: z.string().min(1).max(200),
  "cf-turnstile-response": z.string().max(4000).optional(),
});

export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const { "cf-turnstile-response": captcha, ...body } = await parseJson(request, schema);
  await assertHuman(captcha, clientIp(request));
  const user = await signup({ ...body, ip: clientIp(request) });
  await startSession(user.id, request.headers.get("user-agent") ?? "");
  return NextResponse.json({ ok: true }, { status: 201 });
});
