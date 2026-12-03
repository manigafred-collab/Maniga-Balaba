import { NextResponse } from "next/server";
import { assertSameOrigin, handle } from "@/lib/http";
import { primaryWorkspace, requireUser } from "@/server/auth/guard";
import { revokeInvitation } from "@/server/services/team";

export const DELETE = handle(async (request: Request, { params }: { params: Promise<{ invitationId: string }> }) => {
  assertSameOrigin(request);
  const { invitationId } = await params;
  const { user } = await requireUser();
  const workspace = await primaryWorkspace(user.id);
  await revokeInvitation(user, workspace.id, invitationId);
  return NextResponse.json({ ok: true });
});
