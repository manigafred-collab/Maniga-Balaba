import { NextResponse } from "next/server";
import { handleStripeEvent, verifyStripeSignature } from "@/server/services/payments";

/** Notifications Stripe : signature vérifiée avant toute action. */
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET ?? "";
  const payload = await request.text();
  if (!verifyStripeSignature(payload, request.headers.get("stripe-signature"), secret)) {
    return NextResponse.json({ error: "Signature invalide" }, { status: 400 });
  }
  try {
    const result = await handleStripeEvent(JSON.parse(payload));
    return NextResponse.json({ received: true, ...result });
  } catch (error) {
    console.error("[stripe] échec de traitement", error);
    // 500 : Stripe renverra l'évènement plus tard (traitement idempotent).
    return NextResponse.json({ error: "Traitement impossible" }, { status: 500 });
  }
}
