import { createCipheriv, createECDH, createPrivateKey, generateKeyPairSync, hkdfSync, randomBytes, sign, type ECDH } from "node:crypto";

// Notifications push du navigateur (Web Push), sans bibliothèque externe :
// identification du serveur par VAPID (RFC 8292) et chiffrement du contenu
// « aes128gcm » (RFC 8291). Seuls les services push des navigateurs sont
// joignables : l'adresse d'abonnement est vérifiée avant chaque envoi.

const b64u = (buf: Buffer | Uint8Array) => Buffer.from(buf).toString("base64url");

export interface VapidKeys {
  /** Clé publique brute (65 octets, non compressée), en base64url : applicationServerKey. */
  publicKey: string;
  /** Clé privée au format JWK. */
  privateJwk: { kty: string; crv: string; x: string; y: string; d: string };
}

export function generateVapidKeys(): VapidKeys {
  const { privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const jwk = privateKey.export({ format: "jwk" }) as VapidKeys["privateJwk"];
  const raw = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, "base64url"), Buffer.from(jwk.y, "base64url")]);
  return { publicKey: b64u(raw), privateJwk: jwk };
}

const PUSH_HOSTS = [/(^|\.)fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];

/** Adresse d'abonnement acceptée : HTTPS vers un service push connu. */
export function isPushEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    return url.protocol === "https:" && !url.port && PUSH_HOSTS.some((re) => re.test(url.hostname));
  } catch {
    return false;
  }
}

export function vapidHeader(endpoint: string, keys: VapidKeys, subject: string, now = Date.now()): string {
  const header = b64u(Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const payload = b64u(Buffer.from(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject })));
  const key = createPrivateKey({ key: keys.privateJwk, format: "jwk" });
  const signature = sign("sha256", Buffer.from(`${header}.${payload}`), { key, dsaEncoding: "ieee-p1363" });
  return `vapid t=${header}.${payload}.${b64u(signature)}, k=${keys.publicKey}`;
}

/** Chiffre le contenu pour un abonnement (clé p256dh et secret auth du navigateur). */
export function encryptPayload(plaintext: Buffer, p256dh: string, auth: string, salt = randomBytes(16), ephemeral?: ECDH): Buffer {
  const uaPublic = Buffer.from(p256dh, "base64url");
  const authSecret = Buffer.from(auth, "base64url");
  if (uaPublic.length !== 65 || authSecret.length < 16) throw new Error("Abonnement push invalide");
  const ecdh = ephemeral ?? createECDH("prime256v1");
  if (!ephemeral) ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey();
  const shared = ecdh.computeSecret(uaPublic);
  const keyInfo = Buffer.concat([Buffer.from("WebPush: info\0"), uaPublic, asPublic]);
  const ikm = Buffer.from(hkdfSync("sha256", shared, authSecret, keyInfo, 32));
  const cek = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16));
  const nonce = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12));
  const cipher = createCipheriv("aes-128-gcm", cek, nonce);
  const body = Buffer.concat([cipher.update(Buffer.concat([plaintext, Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
  const rs = Buffer.alloc(4);
  rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([asPublic.length]), asPublic, body]);
}

export interface PushMessage {
  title: string;
  body: string;
  url: string;
  tag?: string;
}

/** Envoie une notification. Renvoie « gone » si l'abonnement n'existe plus (à supprimer). */
export async function sendPush(
  subscription: { endpoint: string; p256dh: string; auth: string },
  message: PushMessage,
  keys: VapidKeys,
  subject: string,
  fetchImpl: typeof fetch = fetch,
): Promise<"sent" | "gone" | "failed"> {
  if (!isPushEndpoint(subscription.endpoint)) return "gone";
  try {
    const body = encryptPayload(Buffer.from(JSON.stringify(message)), subscription.p256dh, subscription.auth);
    const response = await fetchImpl(subscription.endpoint, {
      method: "POST",
      headers: {
        authorization: vapidHeader(subscription.endpoint, keys, subject),
        "content-encoding": "aes128gcm",
        "content-type": "application/octet-stream",
        ttl: "86400",
        urgency: "high",
      },
      body: new Uint8Array(body),
      redirect: "error",
      signal: AbortSignal.timeout(8_000),
    });
    if (response.status === 404 || response.status === 410) return "gone";
    if (!response.ok) {
      console.error("[push] refus", response.status, (await response.text()).slice(0, 200));
      return "failed";
    }
    return "sent";
  } catch (error) {
    console.error("[push] envoi impossible", error instanceof Error ? error.message : error);
    return "failed";
  }
}
