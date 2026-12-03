import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, parseJson } from "@/lib/http";
import { primaryWorkspace, requireUser } from "@/server/auth/guard";
import { inviteMember, teamOverview } from "@/server/services/team";

export const GET = handle(async () => {
  const { user } = await requireUser();
  const workspace = await primaryWorkspace(user.id);
  return NextResponse.json(await teamOverview(user, workspace.id));
});

/** Invitation : le lien est renvoyé une fois pour pouvoir le transmettre soi-même. */
export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const { user } = await requireUser();
  const workspace = await primaryWorkspace(user.id);
  const body = await parseJson(request, z.object({ email: z.string().max(200), role: z.string().max(20) }));
  return NextResponse.json(await inviteMember(user, workspace.id, body), { status: 201 });
});
