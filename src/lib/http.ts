import { NextResponse } from "next/server";
import type { ZodError, ZodTypeAny, output } from "zod";

/** Erreur métier avec code HTTP ; le message est montré tel quel à l'utilisateur. */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export function jsonError(status: number, message: string, details?: unknown) {
  return NextResponse.json({ error: message, details }, { status });
}

function zodFields(error: ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    fields[key] ??= issue.message;
  }
  return fields;
}

export async function parseJson<S extends ZodTypeAny>(request: Request, schema: S, maxBytes = 1_000_000): Promise<output<S>> {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > maxBytes) throw new HttpError(413, "Requête trop volumineuse");
  const text = await request.text();
  if (text.length > maxBytes) throw new HttpError(413, "Requête trop volumineuse");
  let body: unknown;
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    throw new HttpError(400, "Corps de requête illisible");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new HttpError(400, "Certaines informations sont invalides", { fields: zodFields(parsed.error) });
  return parsed.data;
}

/**
 * Protection CSRF des requêtes qui modifient des données : l'origine doit être
 * celle du site. Les cookies de session sont en SameSite=Lax en complément.
 */
export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (origin) {
    let originHost = "";
    try {
      originHost = new URL(origin).host;
    } catch {
      throw new HttpError(403, "Origine refusée");
    }
    if (originHost !== host) throw new HttpError(403, "Origine refusée");
    return;
  }
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") throw new HttpError(403, "Origine refusée");
}

export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "inconnue";
}

/** Enveloppe de route : convertit les erreurs en réponses JSON sans divulguer de détails internes. */
export function handle<Args extends unknown[]>(fn: (...args: Args) => Promise<Response>) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (error) {
      if (error instanceof HttpError) return jsonError(error.status, error.message, error.details);
      console.error("[api] erreur inattendue", error);
      return jsonError(500, "Une erreur est survenue. Réessayez dans un instant.");
    }
  };
}
