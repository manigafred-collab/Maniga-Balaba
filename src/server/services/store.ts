import { HttpError } from "@/lib/http";
import { discountInputSchema, productInputSchema, readStoreSettings, slugify, storeSettingsSchema, type StoreSettings } from "@/commerce/settings";
import { requireProject } from "@/server/auth/guard";
import { openSecret, sealSecret } from "@/server/auth/secrets";
import { getRepo } from "@/server/db";
import type { DiscountCode, Product, Project, User } from "@/server/db/types";
import { audit } from "./audit";
import { workspacePlan } from "./billing";

// Boutique d'un site : réglages, fiches produits, codes promo. Les droits
// suivent ceux du site (lecture : viewer ; modification : editor ; secrets : owner).

export async function storeSettings(projectId: string): Promise<StoreSettings> {
  const repo = await getRepo();
  return readStoreSettings((await repo.getStore(projectId))?.settings);
}

export async function getStoreForUser(user: User, projectId: string) {
  const { project, membership } = await requireProject(projectId, user.id, "viewer");
  const repo = await getRepo();
  const store = await repo.getStore(project.id);
  return {
    project,
    role: membership.role,
    settings: readStoreSettings(store?.settings),
    // Le navigateur sait seulement si un jeton est enregistré, jamais sa valeur.
    hasMetaCapiToken: Boolean(store?.secrets?.metaCapiToken),
  };
}

export async function updateStoreSettings(user: User, projectId: string, input: unknown): Promise<StoreSettings> {
  const { project } = await requireProject(projectId, user.id, "editor");
  const parsed = storeSettingsSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new HttpError(400, `Réglage invalide : ${issue.path.join(".")} — ${issue.message}`);
  }
  const repo = await getRepo();
  await repo.upsertStore({ projectId: project.id, workspaceId: project.workspaceId, settings: parsed.data });
  await audit({ action: "store.settings_updated", targetType: "project", targetId: project.id, workspaceId: project.workspaceId, userId: user.id });
  return parsed.data;
}

/** Jeton de l'API Conversions Meta : propriétaire uniquement, chiffré au repos. */
export async function setMetaCapiToken(user: User, projectId: string, token: string | null): Promise<void> {
  const { project } = await requireProject(projectId, user.id, "owner");
  const value = token?.trim() ?? "";
  if (value && !/^[A-Za-z0-9_-]{20,400}$/.test(value)) throw new HttpError(400, "Ce jeton ne ressemble pas à un jeton d'accès Meta.");
  const repo = await getRepo();
  const store = await repo.getStore(project.id);
  const secrets = { ...(store?.secrets ?? {}) };
  if (value) secrets.metaCapiToken = sealSecret(value);
  else delete secrets.metaCapiToken;
  await repo.upsertStore({ projectId: project.id, workspaceId: project.workspaceId, secrets });
  await audit({ action: value ? "store.capi_token_set" : "store.capi_token_removed", targetType: "project", targetId: project.id, workspaceId: project.workspaceId, userId: user.id });
}

export async function metaCapiToken(projectId: string): Promise<string | null> {
  const repo = await getRepo();
  return openSecret((await repo.getStore(projectId))?.secrets?.metaCapiToken);
}

// ---------------------------------------------------------------- produits

function parseProduct(input: unknown) {
  const parsed = productInputSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new HttpError(400, `${issue.message}${issue.path.length ? ` (${issue.path.join(".")})` : ""}`);
  }
  return parsed.data;
}

async function uniqueSlug(projectId: string, base: string, exceptId?: string): Promise<string> {
  const repo = await getRepo();
  const root = slugify(base);
  for (let i = 1; i < 200; i++) {
    const candidate = i === 1 ? root : `${root.slice(0, 74)}-${i}`;
    const existing = await repo.getProductBySlug(projectId, candidate);
    if (!existing || existing.id === exceptId) return candidate;
  }
  throw new HttpError(409, "Impossible de trouver une adresse libre pour ce produit.");
}

async function productOf(project: Project, productId: string): Promise<Product> {
  const repo = await getRepo();
  const product = /^[0-9a-f-]{36}$/i.test(productId) ? await repo.getProduct(productId) : null;
  if (!product || product.projectId !== project.id) throw new HttpError(404, "Produit introuvable.");
  return product;
}

export async function listProductsForUser(user: User, projectId: string) {
  const { project } = await requireProject(projectId, user.id, "viewer");
  const repo = await getRepo();
  return repo.listProducts(project.id);
}

export async function getProductForUser(user: User, projectId: string, productId: string) {
  const { project } = await requireProject(projectId, user.id, "viewer");
  return productOf(project, productId);
}

export async function createProduct(user: User, projectId: string, input: unknown): Promise<Product> {
  const { project } = await requireProject(projectId, user.id, "editor");
  const data = parseProduct(input);
  const repo = await getRepo();
  const plan = await workspacePlan(project.workspaceId);
  const count = (await repo.listProducts(project.id)).length;
  if (count >= plan.limits.products) throw new HttpError(402, `Votre offre ${plan.name} permet ${plan.limits.products} produits par boutique. Passez à l'offre supérieure pour en ajouter.`);
  const slug = data.slug ? await assertFreeSlug(project.id, data.slug) : await uniqueSlug(project.id, data.name);
  const product = await repo.createProduct({ ...data, slug, projectId: project.id, workspaceId: project.workspaceId });
  await audit({ action: "product.created", targetType: "product", targetId: product.id, workspaceId: project.workspaceId, userId: user.id });
  return product;
}

async function assertFreeSlug(projectId: string, slug: string, exceptId?: string): Promise<string> {
  const repo = await getRepo();
  const existing = await repo.getProductBySlug(projectId, slug);
  if (existing && existing.id !== exceptId) throw new HttpError(409, "Un autre produit utilise déjà cette adresse.");
  return slug;
}

export async function updateProduct(user: User, projectId: string, productId: string, input: unknown): Promise<Product> {
  const { project } = await requireProject(projectId, user.id, "editor");
  const product = await productOf(project, productId);
  const data = parseProduct(input);
  const slug = data.slug ? await assertFreeSlug(project.id, data.slug, product.id) : product.slug;
  const repo = await getRepo();
  const updated = await repo.updateProduct(product.id, { ...data, slug });
  if (!updated) throw new HttpError(404, "Produit introuvable.");
  return updated;
}

export async function duplicateProduct(user: User, projectId: string, productId: string): Promise<Product> {
  const { project } = await requireProject(projectId, user.id, "editor");
  const source = await productOf(project, productId);
  const { id: _id, slug: _slug, position: _p, createdAt: _c, updatedAt: _u, projectId: _pr, workspaceId: _w, ...rest } = source;
  return createProduct(user, projectId, { ...rest, name: `${source.name} (copie)`.slice(0, 120), status: "draft" });
}

export async function deleteProduct(user: User, projectId: string, productId: string): Promise<void> {
  const { project } = await requireProject(projectId, user.id, "editor");
  const product = await productOf(project, productId);
  const repo = await getRepo();
  // Les commandes gardent une copie du nom et du prix : rien ne se perd.
  await repo.deleteProduct(product.id);
  await audit({ action: "product.deleted", targetType: "product", targetId: product.id, workspaceId: project.workspaceId, userId: user.id, meta: { name: product.name } });
}

export async function reorderProducts(user: User, projectId: string, ids: string[]): Promise<void> {
  const { project } = await requireProject(projectId, user.id, "editor");
  const repo = await getRepo();
  const products = await repo.listProducts(project.id);
  const known = new Set(products.map((p) => p.id));
  const order = ids.filter((id) => known.has(id));
  for (const [position, id] of order.entries()) await repo.updateProduct(id, { position });
}

// ---------------------------------------------------------------- codes promo

function parseDiscount(input: unknown) {
  const parsed = discountInputSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new HttpError(400, `${issue.message}${issue.path.length ? ` (${issue.path.join(".")})` : ""}`);
  }
  const d = parsed.data;
  return { ...d, startsAt: d.startsAt ? new Date(d.startsAt) : null, endsAt: d.endsAt ? new Date(d.endsAt) : null };
}

async function discountOf(project: Project, id: string): Promise<DiscountCode> {
  const repo = await getRepo();
  const found = (await repo.listDiscounts(project.id)).find((d) => d.id === id);
  if (!found) throw new HttpError(404, "Code promo introuvable.");
  return found;
}

export async function listDiscountsForUser(user: User, projectId: string) {
  const { project } = await requireProject(projectId, user.id, "viewer");
  return (await getRepo()).listDiscounts(project.id);
}

export async function createDiscount(user: User, projectId: string, input: unknown): Promise<DiscountCode> {
  const { project } = await requireProject(projectId, user.id, "editor");
  const repo = await getRepo();
  try {
    const discount = await repo.createDiscount({ ...parseDiscount(input), projectId: project.id });
    await audit({ action: "discount.created", targetType: "project", targetId: project.id, workspaceId: project.workspaceId, userId: user.id, meta: { code: discount.code } });
    return discount;
  } catch (error) {
    if (error instanceof Error && error.message === "DISCOUNT_CODE_TAKEN") throw new HttpError(409, "Ce code existe déjà.");
    throw error;
  }
}

export async function updateDiscount(user: User, projectId: string, id: string, input: unknown): Promise<DiscountCode> {
  const { project } = await requireProject(projectId, user.id, "editor");
  await discountOf(project, id);
  const repo = await getRepo();
  try {
    const updated = await repo.updateDiscount(id, parseDiscount(input));
    if (!updated) throw new HttpError(404, "Code promo introuvable.");
    return updated;
  } catch (error) {
    if (error instanceof Error && error.message === "DISCOUNT_CODE_TAKEN") throw new HttpError(409, "Ce code existe déjà.");
    throw error;
  }
}

export async function deleteDiscount(user: User, projectId: string, id: string): Promise<void> {
  const { project } = await requireProject(projectId, user.id, "editor");
  await discountOf(project, id);
  await (await getRepo()).deleteDiscount(id);
}

// ---------------------------------------------------------------- catalogue public

export interface PublicProduct {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  compareAtPrice: number | null;
  images: string[];
  options: Product["options"];
  offers: Product["offers"];
  available: boolean;
  category: string;
}

export interface Catalog {
  projectId: string;
  currency: string;
  products: PublicProduct[];
}

export function toPublicProduct(p: Product): PublicProduct {
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    description: p.description,
    price: p.price,
    compareAtPrice: p.compareAtPrice,
    images: p.images,
    options: p.options,
    offers: p.offers,
    available: p.stock === null || p.stock > 0,
    category: p.category,
  };
}

/** Produits actifs d'un site, pour son rendu (aucune donnée interne : ni stock exact, ni brouillons). */
export async function publicCatalog(projectId: string): Promise<Catalog> {
  const repo = await getRepo();
  const [products, settings] = await Promise.all([repo.listProducts(projectId, { activeOnly: true }), storeSettings(projectId)]);
  return { projectId, currency: settings.currency, products: products.map(toPublicProduct) };
}
