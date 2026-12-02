import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, clientIp, handle, parseJson } from "@/lib/http";
import { requestPasswordReset } from "@/server/services/accounts";

const schema = z.object({ email: z.string().min(3).max(120) });

export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const { email } = await parseJson(request, schema);
  await requestPasswordReset(email, clientIp(request));
  // Réponse identique que le compte existe ou non.
  return NextResponse.json({ ok: true });
});
