import { HttpError } from "@/lib/http";

// Cloudflare Turnstile (anti-robots) sur l'inscription. Facultatif : actif
// seulement si NEXT_PUBLIC_TURNSTILE_SITE_KEY et TURNSTILE_SECRET_KEY sont définis.

export function turnstileSiteKey(): string | null {
  return process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && process.env.TURNSTILE_SECRET_KEY ? process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY : null;
}

export async function assertHuman(token: string | undefined, ip: string, fetchImpl: typeof fetch = fetch): Promise<void> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret || !process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) return;
  if (!token) throw new HttpError(400, "Merci de cocher la vérification anti-robots.");
  try {
    const response = await fetchImpl("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(8_000),
    });
    const data = (await response.json()) as { success?: boolean };
    if (!data.success) throw new HttpError(400, "La vérification anti-robots a échoué. Réessayez.");
  } catch (error) {
    if (error instanceof HttpError) throw error;
    // Cloudflare injoignable : on n'empêche pas l'inscription (les limites de débit restent actives).
    console.warn("[turnstile] vérification impossible", error instanceof Error ? error.message : error);
  }
}
