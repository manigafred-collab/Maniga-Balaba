import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { PLATFORM } from "@/config/platform";
import { clientIp, HttpError } from "@/lib/http";
import { finishGoogle, googleConfigured, OAUTH_COOKIE } from "@/server/auth/google";
import { startSession } from "@/server/auth/session";
import { signInWithGoogle } from "@/server/services/accounts";

export async function GET(request: Request) {
  const base = PLATFORM.url.replace(/\/$/, "");
  const fail = (message: string) => NextResponse.redirect(`${base}/connexion?erreur=${encodeURIComponent(message)}`, 303);
  if (!googleConfigured()) return fail("Connexion Google non configurée.");
  const store = await cookies();
  const raw = store.get(OAUTH_COOKIE)?.value;
  store.delete(OAUTH_COOKIE);
  const params = new URL(request.url).searchParams;
  let saved: { state?: string; verifier?: string; nonce?: string; next?: string } = {};
  try {
    saved = raw ? JSON.parse(raw) : {};
  } catch {
    saved = {};
  }
  const code = params.get("code");
  if (params.get("error")) return fail("Connexion Google annulée.");
  if (!code || !saved.state || params.get("state") !== saved.state || !saved.verifier || !saved.nonce) return fail("La connexion Google a expiré. Recommencez.");
  try {
    const identity = await finishGoogle(code, saved.verifier, saved.nonce);
    const user = await signInWithGoogle({ ...identity, ip: clientIp(request) });
    await startSession(user.id, request.headers.get("user-agent")?.slice(0, 300) ?? "");
    return NextResponse.redirect(`${base}${saved.next ?? "/app"}`, 303);
  } catch (error) {
    if (!(error instanceof HttpError)) console.error("[google] échec", error);
    return fail(error instanceof HttpError ? error.message : "Connexion Google impossible pour le moment.");
  }
}
