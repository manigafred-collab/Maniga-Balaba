import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, parseJson } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { changePassword } from "@/server/services/accounts";

const schema = z.object({ current: z.string().min(1).max(200), next: z.string().min(1).max(200) });

export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const { user, session } = await requireUser();
  const { current, next } = await parseJson(request, schema);
  await changePassword(user, session.id, current, next);
  return NextResponse.json({ ok: true });
});
