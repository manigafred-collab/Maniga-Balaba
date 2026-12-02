import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, parseJson } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { chatEdit } from "@/server/services/generation";

export const maxDuration = 60;

const schema = z.object({
  message: z.string().trim().min(2).max(2000),
  pageId: z.string().min(1).max(40),
  site: z.unknown().optional(),
});

/** Propose une modification ; l'atelier l'affiche en aperçu et l'utilisateur l'accepte ou non. */
export const POST = handle(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  assertSameOrigin(request);
  const { id } = await params;
  const { user } = await requireUser();
  const body = await parseJson(request, schema, 2_000_000);
  const result = await chatEdit(user, id, body.message, body.pageId, body.site);
  return NextResponse.json({
    summary: result.proposal.summary,
    operations: result.proposal.operations,
    needsAI: result.proposal.needsAI ?? false,
    preview: result.preview,
    destructive: result.destructive,
    simulated: result.simulated,
  });
});
