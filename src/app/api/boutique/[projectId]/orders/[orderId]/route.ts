import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, HttpError, parseJson } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { ORDER_STATUSES } from "@/server/db/types";
import { deferAfterResponse } from "@/server/route-helpers";
import { addOrderNote, assignOrders, getOrderForUser, recordCall, setOrderPaid, setOrdersCourier, setOrderStatus, setPhoneBlocked, updateOrderCustomer } from "@/server/services/orders";

type Ctx = { params: Promise<{ projectId: string; orderId: string }> };

export const GET = handle(async (_request: Request, { params }: Ctx) => {
  const { projectId, orderId } = await params;
  const { user } = await requireUser();
  return NextResponse.json({ order: await getOrderForUser(user, projectId, orderId) });
});

const patchSchema = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  paid: z.boolean().optional(),
  customer: z.unknown().optional(),
  call: z.unknown().optional(),
  note: z.string().max(500).optional(),
  assignee: z.string().uuid().nullable().optional(),
  courierId: z.string().uuid().nullable().optional(),
  blockPhone: z.boolean().optional(),
});

export const PATCH = handle(async (request: Request, { params }: Ctx) => {
  assertSameOrigin(request);
  const { projectId, orderId } = await params;
  const { user } = await requireUser();
  const body = await parseJson(request, patchSchema);
  let order;
  if (body.status) order = await setOrderStatus(user, projectId, orderId, body.status, deferAfterResponse);
  if (body.paid !== undefined) order = await setOrderPaid(user, projectId, orderId, body.paid);
  if (body.customer !== undefined) order = await updateOrderCustomer(user, projectId, orderId, body.customer);
  if (body.call !== undefined) order = await recordCall(user, projectId, orderId, body.call);
  if (body.note !== undefined) order = await addOrderNote(user, projectId, orderId, body.note);
  if (body.assignee !== undefined) await assignOrders(user, projectId, [orderId], body.assignee);
  if (body.courierId !== undefined) await setOrdersCourier(user, projectId, [orderId], body.courierId);
  if (body.blockPhone !== undefined) await setPhoneBlocked(user, projectId, orderId, body.blockPhone);
  if (body.assignee !== undefined || body.courierId !== undefined || body.blockPhone !== undefined) order = await getOrderForUser(user, projectId, orderId);
  if (!order) throw new HttpError(400, "Rien à modifier.");
  return NextResponse.json({ order });
});
