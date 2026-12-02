import { NextResponse } from "next/server";
import { assertSameOrigin, handle } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { signOutOtherSessions } from "@/server/services/accounts";

/** Ferme toutes les autres sessions de l'utilisateur. */
export const DELETE = handle(async (request: Request) => {
  assertSameOrigin(request);
  const { user, session } = await requireUser();
  const closed = await signOutOtherSessions(user, session.id);
  return NextResponse.json({ ok: true, closed });
});
