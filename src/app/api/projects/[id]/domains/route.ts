import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, parseJson } from "@/lib/http";
import { requireProject, requireUser } from "@/server/auth/guard";
import { getRepo } from "@/server/db";
import { addDomain, verificationRecord } from "@/server/services/publishing";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_request: Request, { params }: Ctx) => {
  const { id } = await params;
  const { user } = await requireUser();
  const { project } = await requireProject(id, user.id, "viewer");
  const repo = await getRepo();
  const domains = await repo.listDomains(project.id);
  return NextResponse.json({ domains: domains.map((d) => ({ ...d, record: verificationRecord(d) })) });
});

export const POST = handle(async (request: Request, { params }: Ctx) => {
  assertSameOrigin(request);
  const { id } = await params;
  const { user } = await requireUser();
  const { hostname } = await parseJson(request, z.object({ hostname: z.string().min(4).max(253) }));
  const domain = await addDomain(user, id, hostname);
  return NextResponse.json({ domain: { ...domain, record: verificationRecord(domain) } }, { status: 201 });
});
