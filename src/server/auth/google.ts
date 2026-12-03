import { createHash, randomBytes } from "node:crypto";
import { PLATFORM } from "@/config/platform";
import { HttpError } from "@/lib/http";

// Connexion avec Google (OpenID Connect, code d'autorisation + PKCE).
// Activée seulement si GOOGLE_CLIENT_ID et GOOGLE_CLIENT_SECRET sont définis.
// Adresse de retour à déclarer chez Google : <URL de la plateforme>/api/auth/google/callback

export const OAUTH_COOKIE = "batik_oauth";

export function googleConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

const b64url = (buf: Buffer) => buf.toString("base64url");

export function redirectUri(): string {
  return `${PLATFORM.url.replace(/\/$/, "")}/api/auth/google/callback`;
}

export function startGoogle(): { url: string; cookie: { state: string; verifier: string; nonce: string } } {
  const state = b64url(randomBytes(24));
  const verifier = b64url(randomBytes(48));
  const nonce = b64url(randomBytes(24));
  const challenge = b64url(createHash("sha256").update(verifier).digest());
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "",
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return { url: `https://accounts.google.com/o/oauth2/v2/auth?${params}`, cookie: { state, verifier, nonce } };
}

export interface GoogleIdentity {
  email: string;
  name: string;
}

/**
 * Échange le code contre un jeton d'identité. Reçu directement de Google en
 * HTTPS avec le secret client, le jeton n'a pas besoin d'une vérification de
 * signature (OpenID Connect Core, § 3.1.3.7) ; on vérifie émetteur, audience,
 * expiration, nonce et adresse confirmée.
 */
export async function finishGoogle(code: string, verifier: string, nonce: string, fetchImpl: typeof fetch = fetch): Promise<GoogleIdentity> {
  const response = await fetchImpl("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      redirect_uri: redirectUri(),
      grant_type: "authorization_code",
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new HttpError(401, "Google n'a pas validé la connexion. Réessayez.");
  const { id_token: idToken } = (await response.json()) as { id_token?: string };
  const payload = idToken?.split(".")[1];
  if (!payload) throw new HttpError(401, "Réponse de Google incomplète.");
  const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Record<string, unknown>;
  const issuerOk = claims.iss === "https://accounts.google.com" || claims.iss === "accounts.google.com";
  const audienceOk = claims.aud === process.env.GOOGLE_CLIENT_ID;
  const fresh = typeof claims.exp === "number" && claims.exp * 1000 > Date.now();
  if (!issuerOk || !audienceOk || !fresh || claims.nonce !== nonce) throw new HttpError(401, "Connexion Google refusée (jeton invalide).");
  if (claims.email_verified !== true || typeof claims.email !== "string") throw new HttpError(403, "Votre adresse Google n'est pas confirmée.");
  return { email: claims.email.toLowerCase(), name: typeof claims.name === "string" ? claims.name : "" };
}
