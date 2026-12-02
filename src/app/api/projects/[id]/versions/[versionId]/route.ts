import { NextResponse } from "next/server";
import { handle } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { getVersionConfig } from "@/server/services/projects";

export const GET = handle(async (_request: Request, { params }: { params: Promise<{ id: string; versionId: string }> }) => {
  const { id, versionId } = await params;
  const { user } = await requireUser();
  const version = await getVersionConfig(user, id, versionId);
  return NextResponse.json({ version });
});
