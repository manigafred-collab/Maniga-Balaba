import { NextResponse } from "next/server";
import { devMailboxEnabled, readDevMailbox } from "@/server/auth/mailer";

/** Boîte e-mail de développement (tests de bout en bout). Désactivée en production. */
export async function GET(request: Request) {
  if (!devMailboxEnabled() || process.env.RESEND_API_KEY) return new NextResponse("Introuvable", { status: 404 });
  const to = new URL(request.url).searchParams.get("to") ?? "";
  return NextResponse.json({ messages: readDevMailbox(to) });
}
