import { NextResponse } from "next/server";
import { handle } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { salesDashboard } from "@/server/services/orders";

export const GET = handle(async (request: Request, { params }: { params: Promise<{ projectId: string }> }) => {
  const { projectId } = await params;
  const { user } = await requireUser();
  const days = Number(new URL(request.url).searchParams.get("jours") ?? 30) || 30;
  return NextResponse.json(await salesDashboard(user, projectId, days));
});
