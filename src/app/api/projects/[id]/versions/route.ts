import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, parseJson } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { listVersions, saveVersion } from "@/server/services/projects";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_request: Request, { params }: Ctx) => {
  const { id } = await params;
  const { user } = await requireUser();
  return NextResponse.json(await listVersions(user, id));
});

export const POST = handle(async (request: Request, { params }: Ctx) => {
  assertSameOrigin(request);
  const { id } = await params;
  const { user } = await requireUser();
  const { label, source } = await parseJson(request, z.object({ label: z.string().max(80).default(""), source: z.enum(["manual", "ai_edit"]).default("manual") }));
  const version = await saveVersion(user, id, label, source);
  return NextResponse.json({ version: { id: version.id, number: version.number, label: version.label, createdAt: version.createdAt } }, { status: 201 });
});
