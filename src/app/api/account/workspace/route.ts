import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, HttpError, parseJson } from "@/lib/http";
import { requireUser, WORKSPACE_COOKIE } from "@/server/auth/guard";
import { getRepo } from "@/server/db";

/** Change l'espace de travail courant (uniquement parmi ceux dont on est membre). */
export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const { user } = await requireUser();
  const { workspaceId } = await parseJson(request, z.object({ workspaceId: z.string().uuid() }));
  const repo = await getRepo();
  if (!(await repo.getMembership(workspaceId, user.id))) throw new HttpError(404, "Espace introuvable.");
  (await cookies()).set(WORKSPACE_COOKIE, workspaceId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 365 * 86_400 });
  return NextResponse.json({ ok: true });
});
