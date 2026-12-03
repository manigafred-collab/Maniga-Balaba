import { NextResponse } from "next/server";
import { handle } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { customerHistory } from "@/server/services/orders";

export const GET = handle(async (_request: Request, { params }: { params: Promise<{ projectId: string; orderId: string }> }) => {
  const { projectId, orderId } = await params;
  const { user } = await requireUser();
  return NextResponse.json(await customerHistory(user, projectId, orderId));
});
