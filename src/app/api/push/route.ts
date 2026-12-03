import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, parseJson } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { subscribePush, unsubscribePush, vapidKeys } from "@/server/services/push";

/** Clé publique à donner au navigateur pour s'abonner. */
export const GET = handle(async () => {
  await requireUser();
  return NextResponse.json({ publicKey: (await vapidKeys()).publicKey });
});

export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const { user } = await requireUser();
  await subscribePush(user, await parseJson(request, z.unknown(), 5_000), request.headers.get("user-agent") ?? "");
  return NextResponse.json({ ok: true }, { status: 201 });
});

export const DELETE = handle(async (request: Request) => {
  assertSameOrigin(request);
  const { user } = await requireUser();
  const { endpoint } = await parseJson(request, z.object({ endpoint: z.string().max(1000) }));
  await unsubscribePush(user, endpoint);
  return NextResponse.json({ ok: true });
});
