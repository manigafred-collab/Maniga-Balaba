import { z } from "zod";
import { CREDIT_COSTS } from "@/config/plans";
import { toMinor } from "@/commerce/money";
import { introducedClaim } from "@/engine/claims";
import { HttpError } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import type { AIImage } from "@/ai/types";
import { requireProject } from "@/server/auth/guard";
import { getRepo } from "@/server/db";
import type { User } from "@/server/db/types";
import { safeFetch } from "@/server/integrations/safe-fetch";
import { assertAIBudget } from "./ai-budget";
import { MAX_UPLOAD_BYTES, sniffImage, uploadImage } from "./assets";
import { refundCredits, spendCredits } from "./billing";
import { aiClient } from "./generation";
import { storeSettings } from "./store";

// Création de fiche produit assistée : à partir d'une photo (lecture de l'image
// par le modèle) ou du lien d'une page fournisseur (texte reformulé, jamais
// recopié). Le prix n'est jamais inventé : il vient de la page lue ou du client.

export interface ProductDraft {
  name: string;
  description: string;
  category: string;
  options: { name: string; values: string[] }[];
  images: string[];
  /** Prix trouvé sur la page fournisseur (indicatif, à vérifier). */
  sourcePrice: number | null;
  /** Images trouvées sur la page fournisseur : importées seulement si le client en a les droits. */
  sourceImages: string[];
  simulated: boolean;
}

const draftSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(3000),
  category: z.string().max(60).default(""),
  options: z.array(z.object({ name: z.string().min(1).max(40), values: z.array(z.string().min(1).max(40)).min(1).max(20) })).max(3).default([]),
});

const SYSTEM = `Tu rédiges des fiches produits pour une petite boutique en ligne francophone.
Règles :
- Réponds uniquement par un objet JSON : {"name": string, "description": string, "category": string, "options": [{"name": string, "values": string[]}]}.
- Le nom : court et concret (40 caractères environ).
- La description : 2 à 4 paragraphes courts séparés par une ligne vide, en français simple, ton chaleureux et précis. Termine par une liste de 3 à 5 points commençant par « • ».
- N'invente RIEN qui ne soit pas visible ou écrit dans la source : ni matière précise, ni dimensions, ni garantie, ni certification, ni avis client, ni chiffre, ni promesse de livraison. Si une information utile manque (matière, taille…), écris-la entre crochets pour que le vendeur la complète, par exemple [Matière à préciser].
- Ne recopie pas les phrases d'un autre site : reformule entièrement.
- options : seulement si la source montre clairement des variantes (couleurs, tailles). Sinon [].
- category : un mot ou deux (ex. « Sacs », « Chaussures », « Bijoux »).`;

function fallbackDraft(hint: string): z.infer<typeof draftSchema> {
  const name = hint.trim().slice(0, 80) || "Nouveau produit";
  return {
    name,
    description: `${name}.\n\n[Décrivez le produit : matière, dimensions, couleurs disponibles, conseils d'entretien.]\n\n• [Point fort 1]\n• [Point fort 2]\n• [Point fort 3]`,
    category: "",
    options: [],
  };
}

/** Retire les phrases qui introduisent une affirmation absente de la source (chiffre, garantie, label…). */
export function guardClaims(description: string, source: string): string {
  return description
    .split("\n")
    .map((line) =>
      line
        .split(/(?<=[.!?])\s+/)
        .filter((sentence) => !introducedClaim("", sentence, source))
        .join(" "),
    )
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function runDraft(user: User, projectId: string, input: { user: string; images?: AIImage[]; source: string; hint: string }) {
  const { project } = await requireProject(projectId, user.id, "editor");
  enforceRateLimit(`product-ai:${user.id}`, 20, 60 * 60_000);
  const ai = aiClient();
  await assertAIBudget(ai.isSimulated);
  const ref = `product-ai:${project.id}:${Date.now()}`;
  const charge = !ai.isSimulated;
  if (charge) await spendCredits(project.workspaceId, CREDIT_COSTS.productDraft, "ai_edit", ref);
  try {
    const result = await ai.generateJSON({
      task: "product",
      system: SYSTEM,
      user: input.user,
      images: input.images,
      schema: draftSchema,
      maxTokens: 1500,
      timeoutMs: 45_000,
      fallback: () => fallbackDraft(input.hint),
    });
    const repo = await getRepo();
    await repo.recordAICalls([{ ...result.record, jobId: null, workspaceId: project.workspaceId }]);
    if (charge && result.record.fallbackUsed) await refundCredits(project.workspaceId, CREDIT_COSTS.productDraft, ref);
    const data = result.data;
    return { project, draft: { ...data, description: guardClaims(data.description, input.source) }, simulated: ai.isSimulated || result.record.fallbackUsed };
  } catch (error) {
    if (charge) await refundCredits(project.workspaceId, CREDIT_COSTS.productDraft, ref);
    throw error;
  }
}

export async function draftFromPhoto(user: User, projectId: string, file: File, note: string): Promise<ProductDraft> {
  const { project } = await requireProject(projectId, user.id, "editor");
  if (file.size > MAX_UPLOAD_BYTES) throw new HttpError(413, "Image trop lourde (5 Mo maximum).");
  const bytes = Buffer.from(await file.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) throw new HttpError(415, "Format non accepté. Utilisez PNG, JPEG, WebP ou GIF.");
  // La photo devient la première image du produit.
  const asset = await uploadImage(user, project.workspaceId, project.id, new File([new Uint8Array(bytes)], `photo.${kind.ext}`, { type: kind.mime }));
  const hint = note.trim().slice(0, 300);
  const { draft, simulated } = await runDraft(user, projectId, {
    user: `Voici la photo d'un produit à vendre.${hint ? ` Précisions du vendeur : « ${hint} ».` : ""} Rédige la fiche produit.`,
    images: [{ mediaType: kind.mime as AIImage["mediaType"], base64: bytes.toString("base64") }],
    source: hint,
    hint,
  });
  return { ...draft, images: [asset.url], sourcePrice: null, sourceImages: [], simulated };
}

// ---------------------------------------------------------------- lien fournisseur

function decode(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, " ")
    .trim();
}

function meta(html: string, key: string): string {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*>`, "i");
  const tag = html.match(re)?.[0];
  return tag ? decode(tag.match(/content=["']([^"']*)["']/i)?.[1] ?? "") : "";
}

/** Extrait nom, description, prix et images d'une page produit (balises Open Graph et JSON-LD). */
export function extractProductPage(html: string, baseUrl: string) {
  const found = { name: "", description: "", price: "", currency: "", images: [] as string[] };
  for (const block of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(block[1]);
      const nodes: unknown[] = Array.isArray(data) ? data : data["@graph"] ?? [data];
      const product = nodes.find((n) => {
        const type = (n as { "@type"?: string | string[] })["@type"];
        return type === "Product" || (Array.isArray(type) && type.includes("Product"));
      }) as Record<string, unknown> | undefined;
      if (!product) continue;
      found.name ||= String(product.name ?? "");
      found.description ||= String(product.description ?? "");
      const images = Array.isArray(product.image) ? product.image : product.image ? [product.image] : [];
      found.images.push(...images.map((i) => (typeof i === "string" ? i : String((i as { url?: string }).url ?? ""))));
      const offers = (Array.isArray(product.offers) ? product.offers[0] : product.offers) as Record<string, unknown> | undefined;
      if (offers) {
        found.price ||= String(offers.price ?? offers.lowPrice ?? "");
        found.currency ||= String(offers.priceCurrency ?? "");
      }
    } catch {
      // bloc JSON-LD illisible : ignoré
    }
  }
  found.name ||= meta(html, "og:title") || decode(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "");
  found.description ||= meta(html, "og:description") || meta(html, "description");
  found.price ||= meta(html, "product:price:amount") || meta(html, "og:price:amount");
  found.currency ||= meta(html, "product:price:currency") || meta(html, "og:price:currency");
  const og = meta(html, "og:image");
  if (og) found.images.push(og);
  const images = [...new Set(found.images.map((src) => { try { return new URL(src, baseUrl).toString(); } catch { return ""; } }).filter((src) => src.startsWith("https://")))].slice(0, 8);
  return { name: decode(found.name).slice(0, 200), description: decode(found.description.replace(/<[^>]+>/g, " ")).slice(0, 3000), price: found.price, currency: found.currency.toUpperCase(), images };
}

export async function draftFromLink(user: User, projectId: string, link: string): Promise<ProductDraft> {
  await requireProject(projectId, user.id, "editor");
  enforceRateLimit(`product-link:${user.id}`, 20, 60 * 60_000);
  const page = await safeFetch(link.trim(), { maxBytes: 3_000_000, accept: "text/html,application/xhtml+xml" });
  if (!/html/i.test(page.contentType)) throw new HttpError(400, "Ce lien ne mène pas à une page web.");
  const extracted = extractProductPage(page.body.toString("utf8"), page.url);
  if (!extracted.name && !extracted.description) throw new HttpError(422, "Aucune fiche produit lisible sur cette page. Essayez la création à partir d'une photo.");
  const source = `${extracted.name}\n${extracted.description}`;
  const { draft, simulated } = await runDraft(user, projectId, {
    user: `Informations lues sur la page d'un fournisseur (à reformuler entièrement, sans recopier) :\nNom : ${extracted.name}\nDescription : ${extracted.description.slice(0, 2500)}\n\nRédige la fiche produit pour notre boutique.`,
    source,
    hint: extracted.name,
  });
  const settings = await storeSettings(projectId);
  const sourcePrice = extracted.price && (!extracted.currency || extracted.currency === settings.currency) ? toMinor(extracted.price.replace(/[^\d.,]/g, ""), settings.currency) : null;
  return { ...draft, images: [], sourcePrice, sourceImages: extracted.images, simulated };
}

/** Importe une image du fournisseur dans le stockage de la boutique (le client confirme en avoir les droits). */
export async function importImage(user: User, projectId: string, url: string): Promise<string> {
  const { project } = await requireProject(projectId, user.id, "editor");
  enforceRateLimit(`product-image:${user.id}`, 40, 60 * 60_000);
  const image = await safeFetch(url, { maxBytes: MAX_UPLOAD_BYTES, accept: "image/*" });
  const kind = sniffImage(image.body);
  if (!kind) throw new HttpError(415, "Ce fichier n'est pas une image acceptée.");
  const asset = await uploadImage(user, project.workspaceId, project.id, new File([new Uint8Array(image.body)], `import.${kind.ext}`, { type: kind.mime }));
  return asset.url;
}
