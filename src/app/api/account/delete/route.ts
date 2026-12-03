import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, clientIp, handle, parseJson } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { endSession } from "@/server/auth/session";
import { deleteAccount } from "@/server/services/accounts";

export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const { user } = await requireUser();
  const body = await parseJson(request, z.object({ password: z.string().max(200).default(""), confirm: z.string().max(200) }));
  await deleteAccount(user, { ...body, ip: clientIp(request) });
  await endSession();
  return NextResponse.json({ ok: true });
});
