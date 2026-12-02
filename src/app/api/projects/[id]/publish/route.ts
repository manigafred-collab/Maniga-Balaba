import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, clientIp, handle, parseJson } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { publish, unpublish } from "@/server/services/publishing";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handle(async (request: Request, { params }: Ctx) => {
  assertSameOrigin(request);
  const { id } = await params;
  const { user } = await requireUser();
  const { subdomain } = await parseJson(request, z.object({ subdomain: z.string().max(40) }));
  const publication = await publish(user, id, subdomain, clientIp(request));
  return NextResponse.json({ publication });
});

export const DELETE = handle(async (request: Request, { params }: Ctx) => {
  assertSameOrigin(request);
  const { id } = await params;
  const { user } = await requireUser();
  await unpublish(user, id, clientIp(request));
  return NextResponse.json({ ok: true });
});
