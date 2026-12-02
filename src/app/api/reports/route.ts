import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp, handle, parseJson } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getRepo } from "@/server/db";

const schema = z.object({
  url: z.string().url().max(500),
  reason: z.enum(["arnaque", "contenu_illicite", "droits_auteur", "usurpation", "autre"]),
  details: z.string().max(2000).default(""),
  email: z.string().max(120).default(""),
});

/** Signalement d'un site publié (ouvert à tous, limité en débit). */
export const POST = handle(async (request: Request) => {
  enforceRateLimit(`report:${clientIp(request)}`, 5, 3_600_000);
  const body = await parseJson(request, schema);
  const repo = await getRepo();
  await repo.createReport({ projectId: null, url: body.url, reason: body.reason, details: body.details, reporterEmail: body.email });
  return NextResponse.json({ ok: true }, { status: 201 });
});
