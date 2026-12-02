import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { HttpError } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireMembership } from "@/server/auth/guard";
import { getRepo } from "@/server/db";
import type { Asset, User } from "@/server/db/types";
import { assertStorage } from "./billing";

// Téléversement d'images (logo, photos). Le type est déterminé par le contenu du
// fichier (signature binaire), jamais par son nom ou son en-tête. Le SVG est
// refusé : il peut contenir du script.

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const SIGNATURES: { mime: string; ext: string; test: (b: Buffer) => boolean }[] = [
  { mime: "image/png", ext: "png", test: (b) => b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: "image/jpeg", ext: "jpg", test: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: "image/gif", ext: "gif", test: (b) => b.length > 6 && (b.subarray(0, 6).toString("ascii") === "GIF87a" || b.subarray(0, 6).toString("ascii") === "GIF89a") },
  { mime: "image/webp", ext: "webp", test: (b) => b.length > 12 && b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP" },
];

export function sniffImage(bytes: Buffer): { mime: string; ext: string } | null {
  const match = SIGNATURES.find((s) => s.test(bytes));
  return match ? { mime: match.mime, ext: match.ext } : null;
}

/** Stockage des images : disque local (développement) ou Supabase Storage (production). */
export interface Storage {
  put(key: string, bytes: Buffer, mime: string): Promise<string>;
  get(key: string): Promise<Buffer | null>;
}

export function localStorage(root = process.env.UPLOAD_DIR || path.join(process.cwd(), "uploads")): Storage {
  return {
    async put(key, bytes) {
      const file = path.join(root, key);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, bytes);
      return `/uploads/${key}`;
    },
    async get(key) {
      if (!/^[a-f0-9-]{36}\/[a-f0-9-]{36}\.(png|jpg|gif|webp)$/.test(key)) return null;
      try {
        return await readFile(path.join(root, key));
      } catch {
        return null;
      }
    },
  };
}

/**
 * Supabase Storage par son API HTTP (aucune bibliothèque). Le compartiment est
 * public en lecture (les images s'affichent sur les sites publiés) ; l'écriture
 * exige la clé secrète, qui ne quitte jamais le serveur. Le compartiment est créé
 * au premier envoi s'il n'existe pas.
 */
export function supabaseStorage(projectUrl: string, secretKey: string, bucket = "images", fetchImpl: typeof fetch = fetch): Storage {
  const base = projectUrl.replace(/\/+$/, "");
  // Nouvelles clés (sb_secret_…) : en-tête apikey seul. Anciennes clés JWT (service_role) : apikey + Authorization.
  const auth: Record<string, string> = secretKey.startsWith("sb_") ? { apikey: secretKey } : { apikey: secretKey, authorization: `Bearer ${secretKey}` };
  const objectUrl = (key: string) => `${base}/storage/v1/object/${encodeURIComponent(bucket)}/${key}`;

  async function createBucket(): Promise<void> {
    const response = await fetchImpl(`${base}/storage/v1/bucket`, {
      method: "POST",
      headers: { ...auth, "content-type": "application/json" },
      body: JSON.stringify({ id: bucket, name: bucket, public: true, file_size_limit: MAX_UPLOAD_BYTES, allowed_mime_types: SIGNATURES.map((s) => s.mime) }),
    });
    if (!response.ok && !/already exists|duplicate/i.test(await response.text().catch(() => ""))) {
      throw new Error(`Supabase Storage : création du compartiment refusée (HTTP ${response.status})`);
    }
  }

  async function upload(key: string, bytes: Buffer, mime: string): Promise<Response> {
    return fetchImpl(objectUrl(key), {
      method: "POST",
      headers: { ...auth, "content-type": mime, "cache-control": "31536000", "x-upsert": "false" },
      body: new Uint8Array(bytes),
    });
  }

  return {
    async put(key, bytes, mime) {
      let response = await upload(key, bytes, mime);
      if (!response.ok) {
        const body = await response.text().catch(() => "");
        if (!/bucket not found|not found/i.test(body)) {
          console.error("[stockage] envoi refusé", response.status, body.slice(0, 200));
          throw new HttpError(502, "L'image n'a pas pu être enregistrée. Réessayez dans un instant.");
        }
        await createBucket();
        response = await upload(key, bytes, mime);
        if (!response.ok) throw new HttpError(502, "L'image n'a pas pu être enregistrée. Réessayez dans un instant.");
      }
      return `${base}/storage/v1/object/public/${encodeURIComponent(bucket)}/${key}`;
    },
    // Les images sont servies directement par Supabase.
    async get() {
      return null;
    },
  };
}

/**
 * Stockage selon l'environnement : Supabase si configuré ; sinon disque local,
 * sauf sur un hébergement sans disque persistant (Vercel), où l'envoi est refusé
 * plutôt que de perdre les images au prochain redémarrage.
 */
export function storageFromEnv(env: NodeJS.ProcessEnv = process.env): Storage | null {
  if (env.SUPABASE_URL && env.SUPABASE_SECRET_KEY) return supabaseStorage(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, env.SUPABASE_STORAGE_BUCKET || "images");
  if (env.VERCEL) return null;
  return localStorage();
}

export async function uploadImage(user: User, workspaceId: string, projectId: string | null, file: File, storage: Storage | null = storageFromEnv()): Promise<Asset> {
  if (!storage) throw new HttpError(503, "L'envoi d'images n'est pas encore configuré sur ce serveur (stockage manquant).");
  await requireMembership(workspaceId, user.id, "editor");
  enforceRateLimit(`upload:${user.id}`, 30, 60_000);
  if (file.size === 0) throw new HttpError(400, "Fichier vide.");
  if (file.size > MAX_UPLOAD_BYTES) throw new HttpError(413, "Image trop lourde (5 Mo maximum).");
  const bytes = Buffer.from(await file.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) throw new HttpError(415, "Format non accepté. Utilisez PNG, JPEG, WebP ou GIF.");
  await assertStorage(workspaceId, bytes.length);

  const key = `${workspaceId}/${randomUUID()}.${kind.ext}`;
  const url = await storage.put(key, bytes, kind.mime);
  const repo = await getRepo();
  return repo.createAsset({ workspaceId, projectId, mime: kind.mime, size: bytes.length, storageKey: key, url });
}
