import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, parseJson } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { ORDER_STATUSES } from "@/server/db/types";
import { deferAfterResponse } from "@/server/route-helpers";
import { assignOrders, setOrdersCourier, setOrdersStatus } from "@/server/services/orders";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("status"), ids: z.array(z.string().uuid()).min(1).max(500), status: z.enum(ORDER_STATUSES) }),
  z.object({ action: z.literal("courier"), ids: z.array(z.string().uuid()).min(1).max(500), courierId: z.string().uuid().nullable() }),
  z.object({ action: z.literal("assign"), ids: z.array(z.string().uuid()).min(1).max(500), assignee: z.string().uuid().nullable() }),
]);

/** Actions groupées sur une sélection de commandes. */
export const POST = handle(async (request: Request, { params }: { params: Promise<{ projectId: string }> }) => {
  assertSameOrigin(request);
  const { projectId } = await params;
  const { user } = await requireUser();
  const body = await parseJson(request, schema);
  const count =
    body.action === "status"
      ? await setOrdersStatus(user, projectId, body.ids, body.status, deferAfterResponse)
      : body.action === "courier"
        ? await setOrdersCourier(user, projectId, body.ids, body.courierId)
        : await assignOrders(user, projectId, body.ids, body.assignee);
  return NextResponse.json({ count });
});
