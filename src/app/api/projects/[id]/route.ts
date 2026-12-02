import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, parseJson } from "@/lib/http";
import { requireProject, requireUser } from "@/server/auth/guard";
import { deleteProject, saveDraft } from "@/server/services/projects";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_request: Request, { params }: Ctx) => {
  const { id } = await params;
  const { user } = await requireUser();
  const { project, membership } = await requireProject(id, user.id, "viewer");
  return NextResponse.json({ project, role: membership.role });
});

const saveSchema = z.object({ config: z.unknown(), expectedUpdatedAt: z.string().datetime().optional() });

/** Enregistrement automatique du brouillon (contrôle de modification concurrente). */
export const PATCH = handle(async (request: Request, { params }: Ctx) => {
  assertSameOrigin(request);
  const { id } = await params;
  const { user } = await requireUser();
  const body = await parseJson(request, saveSchema, 2_000_000);
  const project = await saveDraft(user, id, body.config, body.expectedUpdatedAt);
  return NextResponse.json({ updatedAt: project.updatedAt });
});

const deleteSchema = z.object({ confirmName: z.string().max(80) });

export const DELETE = handle(async (request: Request, { params }: Ctx) => {
  assertSameOrigin(request);
  const { id } = await params;
  const { user } = await requireUser();
  const { confirmName } = await parseJson(request, deleteSchema);
  await deleteProject(user, id, confirmName);
  return NextResponse.json({ ok: true });
});
