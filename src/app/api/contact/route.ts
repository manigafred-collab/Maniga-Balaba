import { NextResponse } from "next/server";
import { z } from "zod";
import { PLATFORM } from "@/config/platform";
import { clientIp, handle, parseJson } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { sendMail } from "@/server/auth/mailer";

const schema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(120),
  message: z.string().trim().min(5).max(3000),
  website: z.string().max(0).optional(),
});

/** Formulaire de contact de la plateforme elle-même. */
export const POST = handle(async (request: Request) => {
  enforceRateLimit(`contact:${clientIp(request)}`, 5, 3_600_000);
  const body = await parseJson(request, schema);
  await sendMail({ to: PLATFORM.supportEmail, subject: `Contact : ${body.name}`, text: `${body.name} <${body.email}>\n\n${body.message}` });
  return NextResponse.json({ ok: true });
});
