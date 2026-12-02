import { NextResponse } from "next/server";
import { assertSameOrigin, handle } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { restoreVersion } from "@/server/services/projects";

export const POST = handle(async (request: Request, { params }: { params: Promise<{ id: string; versionId: string }> }) => {
  assertSameOrigin(request);
  const { id, versionId } = await params;
  const { user } = await requireUser();
  const project = await restoreVersion(user, id, versionId);
  return NextResponse.json({ config: project?.config, updatedAt: project?.updatedAt });
});
