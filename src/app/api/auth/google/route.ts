import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { googleConfigured, OAUTH_COOKIE, startGoogle } from "@/server/auth/google";

/** Départ vers Google ; l'état, le vérificateur PKCE et la page de retour sont gardés dans un cookie court. */
export async function GET(request: Request) {
  if (!googleConfigured()) return NextResponse.json({ error: "Connexion Google non configurée." }, { status: 404 });
  const suite = new URL(request.url).searchParams.get("suite") ?? "/app";
  const next = suite.startsWith("/") && !suite.startsWith("//") && !suite.startsWith("/\\") ? suite.slice(0, 300) : "/app";
  const { url, cookie } = startGoogle();
  (await cookies()).set(OAUTH_COOKIE, JSON.stringify({ ...cookie, next }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth/google",
    maxAge: 600,
  });
  return NextResponse.redirect(url, 303);
}
