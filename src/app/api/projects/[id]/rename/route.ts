import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, parseJson } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { renameProject } from "@/server/services/projects";

export const POST = handle(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  assertSameOrigin(request);
  const { id } = await params;
  const { user } = await requireUser();
  const { name } = await parseJson(request, z.object({ name: z.string().min(1).max(80) }));
  await renameProject(user, id, name);
  return NextResponse.json({ ok: true });
});
