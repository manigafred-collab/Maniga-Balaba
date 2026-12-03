import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rate-limit";
import { runOnboardingEmails } from "@/server/services/onboarding";

export const maxDuration = 60;

/**
 * Passage quotidien des conseils d'accueil (tâche planifiée de Vercel). Sans
 * risque s'il est appelé par quelqu'un d'autre : chaque conseil n'est envoyé
 * qu'une fois par personne. Avec CRON_SECRET, seul Vercel peut le lancer.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  if (!rateLimit("cron-accueil", 3, 3_600_000)) return NextResponse.json({ error: "Déjà lancé récemment" }, { status: 429 });
  try {
    return NextResponse.json(await runOnboardingEmails());
  } catch (error) {
    console.error("[accueil] échec", error);
    return NextResponse.json({ error: "Échec" }, { status: 500 });
  }
}
