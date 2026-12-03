import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, parseJson } from "@/lib/http";
import { requireUser, WORKSPACE_COOKIE } from "@/server/auth/guard";
import { acceptInvitation } from "@/server/services/team";

export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const { user } = await requireUser();
  const { token } = await parseJson(request, z.object({ token: z.string().max(100) }));
  const { workspaceId } = await acceptInvitation(user, token);
  // L'espace rejoint devient l'espace courant.
  (await cookies()).set(WORKSPACE_COOKIE, workspaceId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 365 * 86_400 });
  return NextResponse.json({ ok: true });
});
