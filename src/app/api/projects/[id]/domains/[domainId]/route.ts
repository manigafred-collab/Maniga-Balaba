import { NextResponse } from "next/server";
import { assertSameOrigin, handle } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { removeDomain, verificationRecord, verifyDomain } from "@/server/services/publishing";

type Ctx = { params: Promise<{ id: string; domainId: string }> };

/** Vérifie l'enregistrement DNS du domaine. */
export const POST = handle(async (request: Request, { params }: Ctx) => {
  assertSameOrigin(request);
  const { id, domainId } = await params;
  const { user } = await requireUser();
  const domain = await verifyDomain(user, id, domainId);
  return NextResponse.json({ domain: { ...domain, record: verificationRecord(domain) } });
});

export const DELETE = handle(async (request: Request, { params }: Ctx) => {
  assertSameOrigin(request);
  const { id, domainId } = await params;
  const { user } = await requireUser();
  await removeDomain(user, id, domainId);
  return NextResponse.json({ ok: true });
});
