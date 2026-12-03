import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, parseJson } from "@/lib/http";
import { primaryWorkspace, requireUser } from "@/server/auth/guard";
import { changeMemberRole, removeMember } from "@/server/services/team";

type Ctx = { params: Promise<{ userId: string }> };

export const PATCH = handle(async (request: Request, { params }: Ctx) => {
  assertSameOrigin(request);
  const { userId } = await params;
  const { user } = await requireUser();
  const workspace = await primaryWorkspace(user.id);
  const { role } = await parseJson(request, z.object({ role: z.enum(["editor", "viewer"]) }));
  await changeMemberRole(user, workspace.id, userId, role);
  return NextResponse.json({ ok: true });
});

/** Retirer un membre, ou quitter l'espace (son propre identifiant). */
export const DELETE = handle(async (request: Request, { params }: Ctx) => {
  assertSameOrigin(request);
  const { userId } = await params;
  const { user } = await requireUser();
  const workspace = await primaryWorkspace(user.id);
  await removeMember(user, workspace.id, userId);
  return NextResponse.json({ ok: true });
});
