import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// Chiffrement des secrets confiés par les clients (jeton de l'API Conversions
// Meta…) avant leur enregistrement en base. Clé : DATA_ENCRYPTION_KEY (au moins
// 32 caractères aléatoires). Sans clé, le secret est enregistré tel quel —
// il reste côté serveur, mais l'exploitant est invité à définir la clé.

function key(): Buffer | null {
  const raw = process.env.DATA_ENCRYPTION_KEY;
  if (!raw || raw.length < 32) return null;
  return createHash("sha256").update(raw).digest();
}

export function encryptionConfigured(): boolean {
  return key() !== null;
}

export function sealSecret(value: string): string {
  const k = key();
  if (!k) return `plain:${value}`;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", k, iv);
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return `v1:${iv.toString("base64")}:${cipher.getAuthTag().toString("base64")}:${data.toString("base64")}`;
}

/** Secret en clair, ou null s'il est illisible (clé changée ou absente). */
export function openSecret(sealed: string | undefined): string | null {
  if (!sealed) return null;
  if (sealed.startsWith("plain:")) return sealed.slice(6);
  const [version, iv, tag, data] = sealed.split(":");
  const k = key();
  if (version !== "v1" || !k || !iv || !tag || !data) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", k, Buffer.from(iv, "base64"));
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
