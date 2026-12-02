import { NextResponse } from "next/server";
import { aiClient } from "@/server/services/generation";
import { getRepo } from "@/server/db";

/** État du service, sans aucun secret. */
export async function GET() {
  const repo = await getRepo();
  const ai = aiClient();
  return NextResponse.json({
    ok: true,
    storage: repo.kind,
    ai: { provider: ai.config.provider, simulated: ai.isSimulated },
    payments: { stripe: Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET) },
    mail: Boolean(process.env.RESEND_API_KEY),
  });
}
