import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { HttpError } from "@/lib/http";

// Lecture d'une page ou d'une image dont l'adresse vient d'un utilisateur
// (lien fournisseur). Protections : http(s) uniquement, ports standard,
// adresses privées / locales refusées à chaque redirection, taille et durée bornées.

function privateIPv4(ip: string): boolean {
  const [a, b] = ip.split(".").map(Number);
  return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
}

export function isPrivateAddress(ip: string): boolean {
  if (isIP(ip) === 4) return privateIPv4(ip);
  const v6 = ip.toLowerCase();
  if (v6 === "::" || v6 === "::1") return true;
  const mapped = v6.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return privateIPv4(mapped[1]);
  return /^(fc|fd|fe8|fe9|fea|feb|ff)/.test(v6) || v6.startsWith("64:ff9b:") || v6.startsWith("2001:db8");
}

async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new HttpError(400, "Adresse invalide.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new HttpError(400, "Seules les adresses http(s) sont acceptées.");
  if (url.username || url.password) throw new HttpError(400, "Adresse invalide.");
  if (url.port && url.port !== "80" && url.port !== "443") throw new HttpError(400, "Port non autorisé.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true }).catch(() => []);
  if (!addresses.length) throw new HttpError(400, "Ce site est introuvable.");
  if (addresses.some((a) => isPrivateAddress(a.address))) throw new HttpError(400, "Cette adresse n'est pas accessible.");
  return url;
}

export async function safeFetch(raw: string, options: { maxBytes: number; accept: string; timeoutMs?: number }): Promise<{ url: string; contentType: string; body: Buffer }> {
  let current = raw;
  const signal = AbortSignal.timeout(options.timeoutMs ?? 8_000);
  for (let hop = 0; hop < 4; hop++) {
    const url = await assertPublicUrl(current);
    let response: Response;
    try {
      response = await fetch(url, {
        redirect: "manual",
        signal,
        headers: { accept: options.accept, "user-agent": "Mozilla/5.0 (compatible; BalabaBot/1.0; +lecture-fiche-produit)" },
      });
    } catch {
      throw new HttpError(502, "Impossible de lire cette page (site injoignable ou trop lent).");
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new HttpError(502, "Redirection invalide.");
      current = new URL(location, url).toString();
      continue;
    }
    if (!response.ok) throw new HttpError(502, `Le site a répondu par une erreur (${response.status}).`);
    const declared = Number(response.headers.get("content-length") ?? 0);
    if (declared > options.maxBytes) throw new HttpError(413, "Contenu trop volumineux.");
    const reader = response.body?.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > options.maxBytes) {
        await reader.cancel();
        throw new HttpError(413, "Contenu trop volumineux.");
      }
      chunks.push(value);
    }
    return { url: url.toString(), contentType: response.headers.get("content-type") ?? "", body: Buffer.concat(chunks) };
  }
  throw new HttpError(502, "Trop de redirections.");
}
