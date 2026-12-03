import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { PLATFORM } from "@/config/platform";
import { dayIn, formatMoney, type CountryCode } from "@/commerce/money";
import { buildItems, discountFor, PricingError, shippingFor, totals } from "@/commerce/pricing";
import { phoneKey, publicOrderSchema, type StoreSettings } from "@/commerce/settings";
import { CONFIRMED_OR_LATER, ORDER_STATUS_LABELS, RELEASED } from "@/commerce/status";
import { HttpError } from "@/lib/http";
import { enforceRateLimit, rateLimit } from "@/lib/rate-limit";
import { requireProject } from "@/server/auth/guard";
import { sendMail } from "@/server/auth/mailer";
import { getRepo } from "@/server/db";
import type { NewOrder } from "@/server/db/repo";
import { ORDER_STATUSES, type Order, type OrderCustomer, type OrderStatus, type Project, type User } from "@/server/db/types";
import { sendMetaPurchase, type BrowserContext } from "@/server/integrations/meta";
import { postToSheet, sheetRow } from "@/server/integrations/sheets";
import { audit } from "./audit";
import { notifyWorkspace } from "./push";
import { metaCapiToken, storeSettings, updateStoreSettings } from "./store";

// Commandes : passées par les visiteurs d'un site publié (paiement à la
// livraison) ou saisies à la main par la boutique. Les montants sont toujours
// recalculés ici, à partir des fiches produits.

/** Tâche à exécuter après la réponse (e-mail, Google Sheets, Meta) ; `after()` côté Next.js. */
export type Defer = (task: () => Promise<unknown>) => void;

const PHONE = /^\+?[\d\s().-]{6,24}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Valide les champs du formulaire de commande selon la configuration de la boutique. */
export function readCustomer(settings: StoreSettings, fields: Record<string, string>): OrderCustomer {
  const customer: OrderCustomer = { name: "", phone: "", email: "", city: "", address: "", note: "", extra: {} };
  const zones = settings.shipping.mode === "zones" ? settings.shipping.zones.map((z) => z.name) : null;
  const enabled = settings.orderForm.fields.filter((f) => f.enabled);
  // Nom et téléphone sont toujours demandés, même si la configuration les a retirés.
  for (const id of ["name", "phone"] as const) {
    if (!enabled.some((f) => f.id === id)) enabled.unshift({ id, label: id === "name" ? "Nom" : "Téléphone", type: id === "name" ? "text" : "tel", required: true, enabled: true, placeholder: "", options: [] });
  }
  if (zones && !enabled.some((f) => f.id === "city")) enabled.push({ id: "city", label: "Zone de livraison", type: "select", required: true, enabled: true, placeholder: "", options: [] });

  for (const field of enabled) {
    const value = (fields[field.id] ?? "").trim().replace(/[ \t]+/g, " ").slice(0, field.type === "textarea" ? 1000 : 200);
    const required = field.required || field.id === "name" || field.id === "phone" || (field.id === "city" && zones !== null);
    if (!value) {
      if (required) throw new HttpError(400, `Champ obligatoire : ${field.label}.`, { fields: { [field.id]: "Obligatoire" } });
      continue;
    }
    if ((field.type === "tel" || field.id === "phone") && !PHONE.test(value)) throw new HttpError(400, `Numéro de téléphone invalide.`, { fields: { [field.id]: "Numéro invalide" } });
    if ((field.type === "email" || field.id === "email") && !EMAIL.test(value)) throw new HttpError(400, `Adresse e-mail invalide.`, { fields: { [field.id]: "Adresse invalide" } });
    if (field.id === "city" && zones) {
      if (!zones.some((z) => z.toLowerCase() === value.toLowerCase())) throw new HttpError(400, "Choisissez une zone de livraison dans la liste.", { fields: { city: "Zone inconnue" } });
    } else if (field.type === "select" && field.options.length && !field.options.includes(value)) {
      throw new HttpError(400, `Choix invalide : ${field.label}.`, { fields: { [field.id]: "Choix invalide" } });
    }
    if (field.id in customer && field.id !== "extra") (customer as unknown as Record<string, string>)[field.id] = value;
    else customer.extra[field.label] = value;
  }
  return customer;
}

async function liveProject(projectId: string): Promise<Project> {
  const repo = await getRepo();
  const project = /^[0-9a-f-]{36}$/i.test(projectId) ? await repo.getProject(projectId) : null;
  const publication = project ? await repo.getPublication(project.id) : null;
  if (!project || publication?.status !== "live") throw new HttpError(404, "Boutique introuvable.");
  return project;
}

interface Draft {
  settings: StoreSettings;
  order: NewOrder;
  effects: { stock: { productId: string; quantity: number }[]; discountId: string | null };
}

async function draftOrder(
  project: Project,
  input: { items: { productId: string; quantity: number; options: Record<string, string> }[]; customer: OrderCustomer; discountCode: string },
  source: Order["source"],
  by: string | null,
  shippingOverride?: number | null,
): Promise<Draft> {
  const repo = await getRepo();
  const settings = await storeSettings(project.id);
  const products = await repo.listProducts(project.id);
  let items;
  let shipping: number;
  let discount = 0;
  let discountId: string | null = null;
  try {
    items = buildItems(products, input.items);
    const subtotal = items.reduce((s, i) => s + i.total, 0);
    const code = input.discountCode.trim().toUpperCase();
    if (code) {
      const found = await repo.getDiscountByCode(project.id, code);
      const result = discountFor(found, subtotal, new Date());
      if (result.problem) throw new HttpError(400, result.problem, { fields: { discountCode: result.problem } });
      discount = result.amount;
      discountId = found!.id;
    }
    shipping = shippingOverride ?? shippingFor(settings, input.customer.city, subtotal - discount);
  } catch (error) {
    if (error instanceof PricingError) throw new HttpError(400, error.message);
    throw error;
  }
  const amounts = totals(items, discount, shipping);
  const now = new Date().toISOString();
  return {
    settings,
    order: {
      projectId: project.id,
      workspaceId: project.workspaceId,
      status: "pending",
      customer: input.customer,
      items,
      ...amounts,
      currency: settings.currency,
      discountCode: discountId ? input.discountCode.trim().toUpperCase() : null,
      source,
      paid: false,
      history: [{ status: "pending", at: now, by }],
      eventId: randomUUID(),
      phoneKey: phoneKey(input.customer.phone),
      flags: [],
    },
    effects: { stock: items.map((i) => ({ productId: i.productId, quantity: i.quantity })), discountId },
  };
}

async function save(draft: Draft): Promise<Order> {
  const repo = await getRepo();
  try {
    return await repo.createOrder(draft.order, draft.effects);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("OUT_OF_STOCK:")) {
      const id = error.message.split(":")[1];
      const name = draft.order.items.find((i) => i.productId === id)?.name ?? "un produit";
      throw new HttpError(409, `Stock insuffisant pour ${name}. Réduisez la quantité ou choisissez un autre produit.`);
    }
    if (error instanceof Error && error.message === "DISCOUNT_EXHAUSTED") throw new HttpError(409, "Ce code promo vient d'atteindre sa limite d'utilisation.");
    throw error;
  }
}

/** Commande d'un visiteur depuis un site publié. */
export async function placePublicOrder(projectId: string, raw: unknown, ctx: { ip: string; userAgent: string; defer: Defer }) {
  enforceRateLimit(`order:${ctx.ip}`, 8, 10 * 60_000);
  enforceRateLimit(`order-site:${projectId}`, 120, 10 * 60_000);
  const parsed = publicOrderSchema.safeParse(raw);
  if (!parsed.success) throw new HttpError(400, "Formulaire incomplet. Vérifiez les champs et réessayez.");
  const input = parsed.data;
  if (input.website) throw new HttpError(400, "Formulaire incomplet.");
  const project = await liveProject(projectId);
  const settings = await storeSettings(project.id);
  const customer = readCustomer(settings, input.fields);
  const key = phoneKey(customer.phone);
  if (key && settings.protection.blockedPhones.includes(key)) {
    throw new HttpError(403, "Nous ne pouvons pas enregistrer cette commande en ligne. Contactez directement la boutique.");
  }
  const draft = await draftOrder(project, { items: input.items, customer, discountCode: settings.orderForm.discountField ? input.discountCode : "" }, "site", null);
  if (settings.protection.flagDuplicates && (await isDuplicate(project.id, key, draft.order.items.map((i) => i.productId)))) draft.order.flags = ["doublon"];
  const order = await save(draft);
  const browser: BrowserContext = { ip: ctx.ip, userAgent: ctx.userAgent.slice(0, 400), fbp: input.fbp, fbc: input.fbc, pageUrl: input.page };
  ctx.defer(() => afterOrder(project, order, draft.settings, browser));
  return {
    number: order.number,
    total: order.total,
    currency: order.currency,
    eventId: order.eventId,
    message: settings.orderForm.successMessage,
    // Le pixel du navigateur n'envoie l'achat que si la boutique le compte à la commande.
    trackPurchase: settings.pixels.metaPurchaseOn === "order",
  };
}

/** Même numéro et même produit dans une commande non annulée de moins de 24 h. */
async function isDuplicate(projectId: string, key: string, productIds: string[]): Promise<boolean> {
  if (!key) return false;
  const repo = await getRepo();
  const since = Date.now() - 86_400_000;
  return (await repo.ordersByPhone(projectId, key, 10)).some(
    (o) => +o.createdAt >= since && !RELEASED.has(o.status) && o.items.some((i) => productIds.includes(i.productId)),
  );
}

/** Vérifie un code promo saisi dans le formulaire (affichage du total avant envoi). */
export async function checkDiscount(projectId: string, raw: unknown, ip: string) {
  if (!rateLimit(`discount:${ip}`, 15, 10 * 60_000)) throw new HttpError(429, "Trop d'essais. Patientez quelques minutes.");
  const parsed = z.object({ code: z.string().trim().min(1).max(30), subtotal: z.number().int().min(0).max(2_000_000_000) }).safeParse(raw);
  if (!parsed.success) throw new HttpError(400, "Code promo invalide.");
  const project = await liveProject(projectId);
  const settings = await storeSettings(project.id);
  if (!settings.orderForm.discountField) throw new HttpError(400, "Les codes promo ne sont pas acceptés sur cette boutique.");
  const repo = await getRepo();
  const result = discountFor(await repo.getDiscountByCode(project.id, parsed.data.code), parsed.data.subtotal, new Date());
  return { amount: result.amount, problem: result.problem };
}

async function afterOrder(project: Project, order: Order, settings: StoreSettings, browser: BrowserContext | null): Promise<void> {
  const repo = await getRepo();
  const tasks: Promise<unknown>[] = [];
  if (settings.notifications.newOrder) {
    const owner = settings.notifications.email ? null : await repo.getUserById(project.createdBy);
    const to = settings.notifications.email || owner?.email;
    if (to) tasks.push(sendMail({ to, subject: `Nouvelle commande n° ${order.number} · ${project.name}`, text: orderMail(project, order) }).catch(() => {}));
  }
  if (settings.integrations.sheetsWebhookUrl) {
    tasks.push(postToSheet(settings.integrations.sheetsWebhookUrl, { type: "commande", commande: sheetRow(order, project.name) }));
  }
  if (settings.pixels.metaPurchaseOn === "order" && order.source === "site") tasks.push(sendPurchase(project, order, settings, browser));
  tasks.push(
    notifyWorkspace(project.workspaceId, {
      title: `Nouvelle commande n° ${order.number}`,
      body: `${order.customer.name} · ${order.items.map((i) => `${i.quantity} × ${i.name}`).join(", ")} · ${formatMoney(order.total, order.currency)}`,
      url: `/app/boutique/${project.id}/commandes?n=${order.number}`,
      tag: `commande-${order.id}`,
    }),
  );
  await Promise.allSettled(tasks);
}

async function sendPurchase(project: Project, order: Order, settings: StoreSettings, browser: BrowserContext | null) {
  if (!settings.pixels.metaPixelId) return;
  const token = await metaCapiToken(project.id);
  if (!token) return;
  await sendMetaPurchase({ pixelId: settings.pixels.metaPixelId, token, order, country: settings.country as CountryCode, browser });
}

function orderMail(project: Project, order: Order): string {
  const money = (v: number) => formatMoney(v, order.currency);
  const lines = order.items.map((i) => `• ${i.quantity} × ${i.name}${Object.keys(i.options).length ? ` (${Object.entries(i.options).map(([k, v]) => `${k} : ${v}`).join(", ")})` : ""}${i.offerLabel ? ` — ${i.offerLabel}` : ""} : ${money(i.total)}`);
  const c = order.customer;
  return [
    `Nouvelle commande sur ${project.name}.`,
    "",
    `Client : ${c.name}`,
    `Téléphone : ${c.phone}`,
    c.city ? `Ville : ${c.city}` : null,
    c.address ? `Adresse : ${c.address}` : null,
    c.email ? `E-mail : ${c.email}` : null,
    c.note ? `Précisions : ${c.note}` : null,
    ...Object.entries(c.extra).map(([k, v]) => `${k} : ${v}`),
    "",
    ...lines,
    order.discount ? `Réduction${order.discountCode ? ` (${order.discountCode})` : ""} : −${money(order.discount)}` : null,
    `Livraison : ${order.shipping ? money(order.shipping) : "offerte"}`,
    `Total à encaisser : ${money(order.total)}`,
    "",
    `Gérer la commande : ${PLATFORM.url}/app/boutique/${project.id}/commandes?n=${order.number}`,
  ]
    .filter((l) => l !== null)
    .join("\n");
}

// ---------------------------------------------------------------- gestion

async function orderOf(project: Project, orderId: string): Promise<Order> {
  const repo = await getRepo();
  const order = /^[0-9a-f-]{36}$/i.test(orderId) ? await repo.getOrder(orderId) : null;
  if (!order || order.projectId !== project.id) throw new HttpError(404, "Commande introuvable.");
  return order;
}

export const orderFilterSchema = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  query: z.string().max(80).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});

export async function listOrdersForUser(user: User, projectId: string, filter: z.infer<typeof orderFilterSchema>, pageSize = 25) {
  const { project } = await requireProject(projectId, user.id, "viewer");
  const repo = await getRepo();
  // « Nouvelles » : ordre de la file de confirmation (rappels dus, jamais appelées, injoignables).
  const result = await repo.listOrders(project.id, { status: filter.status, query: filter.query, queue: filter.status === "pending", limit: pageSize, offset: (filter.page - 1) * pageSize });
  return { ...result, page: filter.page, pageSize };
}

export async function getOrderForUser(user: User, projectId: string, orderId: string) {
  const { project } = await requireProject(projectId, user.id, "viewer");
  return orderOf(project, orderId);
}

export async function setOrderStatus(user: User, projectId: string, orderId: string, status: OrderStatus, defer: Defer): Promise<Order> {
  const { project } = await requireProject(projectId, user.id, "editor");
  const order = await orderOf(project, orderId);
  if (order.status === status) return order;
  const repo = await getRepo();
  // Une commande annulée ou retournée rend son stock ; réactivée, elle le reprend.
  const wasReleased = RELEASED.has(order.status);
  const isReleased = RELEASED.has(status);
  if (wasReleased !== isReleased) for (const item of order.items) await repo.adjustStock(item.productId, isReleased ? item.quantity : -item.quantity);
  const history = [...order.history, { status, at: new Date().toISOString(), by: user.id }];
  const updated = await repo.updateOrder(order.id, { status, history, ...(status === "delivered" ? { paid: true } : {}) });
  if (!updated) throw new HttpError(404, "Commande introuvable.");
  await audit({ action: "order.status", targetType: "order", targetId: order.id, workspaceId: project.workspaceId, userId: user.id, meta: { from: order.status, to: status, number: order.number } });

  const settings = await storeSettings(project.id);
  const firstConfirmation = CONFIRMED_OR_LATER.has(status) && !order.history.some((h) => CONFIRMED_OR_LATER.has(h.status));
  defer(async () => {
    const tasks: Promise<unknown>[] = [];
    if (settings.integrations.sheetsWebhookUrl) {
      tasks.push(postToSheet(settings.integrations.sheetsWebhookUrl, { type: "statut", site: project.name, numero: order.number, statut: ORDER_STATUS_LABELS[status] }));
    }
    if (firstConfirmation && settings.pixels.metaPurchaseOn === "confirmed" && updated.source === "site") tasks.push(sendPurchase(project, updated, settings, null));
    await Promise.allSettled(tasks);
  });
  return updated;
}

export async function setOrderPaid(user: User, projectId: string, orderId: string, paid: boolean): Promise<Order> {
  const { project } = await requireProject(projectId, user.id, "editor");
  const order = await orderOf(project, orderId);
  const repo = await getRepo();
  return (await repo.updateOrder(order.id, { paid }))!;
}

const customerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().regex(PHONE, "Numéro invalide"),
  email: z.string().trim().max(120).refine((v) => v === "" || EMAIL.test(v), "Adresse invalide").default(""),
  city: z.string().trim().max(120).default(""),
  address: z.string().trim().max(300).default(""),
  note: z.string().trim().max(1000).default(""),
});

export async function updateOrderCustomer(user: User, projectId: string, orderId: string, input: unknown): Promise<Order> {
  const { project } = await requireProject(projectId, user.id, "editor");
  const order = await orderOf(project, orderId);
  const parsed = customerSchema.safeParse(input);
  if (!parsed.success) throw new HttpError(400, parsed.error.issues[0].message);
  const repo = await getRepo();
  return (await repo.updateOrder(order.id, { customer: { ...parsed.data, extra: order.customer.extra } }))!;
}

export const manualOrderSchema = z.object({
  items: z.array(z.object({ productId: z.string().uuid(), quantity: z.number().int().min(1).max(1000), options: z.record(z.string().max(40), z.string().max(40)).default({}) })).min(1).max(30),
  customer: customerSchema,
  discountCode: z.string().trim().max(30).default(""),
  /** Frais de livraison saisis à la main ; null = calcul selon les réglages. */
  shipping: z.number().int().min(0).max(2_000_000_000).nullable().default(null),
  status: z.enum(ORDER_STATUSES).default("confirmed"),
});

/** Commande saisie par la boutique (téléphone, WhatsApp, magasin). */
export async function createManualOrder(user: User, projectId: string, input: unknown): Promise<Order> {
  const { project } = await requireProject(projectId, user.id, "editor");
  const parsed = manualOrderSchema.safeParse(input);
  if (!parsed.success) throw new HttpError(400, parsed.error.issues[0].message);
  const data = parsed.data;
  const draft = await draftOrder(project, { items: data.items, customer: { ...data.customer, extra: {} }, discountCode: data.discountCode }, "manual", user.id, data.shipping);
  if (data.status !== "pending") draft.order.history.push({ status: data.status, at: new Date().toISOString(), by: user.id });
  draft.order.status = data.status;
  if (data.status === "delivered") draft.order.paid = true;
  // Une commande saisie directement « annulée » ne sort pas de stock.
  if (RELEASED.has(data.status)) draft.effects.stock = [];
  const order = await save(draft);
  await audit({ action: "order.manual_created", targetType: "order", targetId: order.id, workspaceId: project.workspaceId, userId: user.id, meta: { number: order.number } });
  return order;
}

// ---------------------------------------------------------------- export CSV

/** Neutralise les formules (=, +, -, @) pour qu'un tableur ne les exécute pas. */
export function csvCell(value: string | number): string {
  let text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export async function exportOrdersCsv(user: User, projectId: string, filter: { status?: OrderStatus; query?: string }): Promise<{ filename: string; csv: string }> {
  const { project } = await requireProject(projectId, user.id, "viewer");
  enforceRateLimit(`export:${user.id}`, 20, 60 * 60_000);
  const repo = await getRepo();
  const settings = await storeSettings(project.id);
  const { orders } = await repo.listOrders(project.id, { ...filter, limit: 10_000, offset: 0 });
  const amount = (v: number, currency: string) => formatMoney(v, currency).replace(/[  ]/g, " ");
  const header = ["Numéro", "Date", "Statut", "Payée", "Client", "Téléphone", "Ville", "Adresse", "E-mail", "Produits", "Sous-total", "Livraison", "Réduction", "Total", "Code promo", "Source", "Autres informations"];
  const rows = orders.map((o) => [
    o.number,
    new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: settings.timezone }).format(o.createdAt),
    ORDER_STATUS_LABELS[o.status],
    o.paid ? "oui" : "non",
    o.customer.name,
    o.customer.phone,
    o.customer.city,
    o.customer.address,
    o.customer.email,
    o.items.map((i) => `${i.quantity} × ${i.name}${Object.keys(i.options).length ? ` (${Object.values(i.options).join(", ")})` : ""}`).join(" ; "),
    amount(o.subtotal, o.currency),
    amount(o.shipping, o.currency),
    amount(o.discount, o.currency),
    amount(o.total, o.currency),
    o.discountCode ?? "",
    o.source === "site" ? "site" : "saisie manuelle",
    [o.customer.note, ...Object.entries(o.customer.extra).map(([k, v]) => `${k} : ${v}`)].filter(Boolean).join(" ; "),
  ]);
  // Point-virgule et BOM : ouverture directe dans Excel en français.
  const csv = "﻿" + [header, ...rows].map((r) => r.map(csvCell).join(";")).join("\r\n");
  await audit({ action: "orders.exported", targetType: "project", targetId: project.id, workspaceId: project.workspaceId, userId: user.id, meta: { count: orders.length } });
  return { filename: `commandes-${dayIn(new Date(), settings.timezone)}.csv`, csv };
}

// ---------------------------------------------------------------- statistiques

export async function salesDashboard(user: User, projectId: string, days: number) {
  const { project } = await requireProject(projectId, user.id, "viewer");
  const range = Math.min(Math.max(Math.round(days), 1), 365);
  const repo = await getRepo();
  const settings = await storeSettings(project.id);
  const tz = settings.timezone;
  const start = new Date(Date.now() - (range - 1) * 86_400_000);
  const startDay = dayIn(start, tz);
  const [{ orders }, visits] = await Promise.all([
    repo.listOrders(project.id, { since: new Date(start.getTime() - 86_400_000), limit: 20_000, offset: 0 }),
    repo.visitStats(project.id, startDay),
  ]);
  const inRange = orders.filter((o) => dayIn(o.createdAt, tz) >= startDay);

  const dayKeys: string[] = [];
  for (let i = range - 1; i >= 0; i--) dayKeys.push(dayIn(new Date(Date.now() - i * 86_400_000), tz));
  const byDay = new Map(dayKeys.map((d) => [d, { day: d, orders: 0, revenue: 0, visitors: 0 }]));
  for (const v of visits) {
    const d = byDay.get(v.day);
    if (d) d.visitors = v.visitors;
  }
  const byStatus = Object.fromEntries(ORDER_STATUSES.map((s) => [s, { count: 0, amount: 0 }])) as Record<OrderStatus, { count: number; amount: number }>;
  const products = new Map<string, { name: string; quantity: number; amount: number }>();
  for (const o of inRange) {
    byStatus[o.status].count += 1;
    byStatus[o.status].amount += o.total;
    const d = byDay.get(dayIn(o.createdAt, tz));
    if (d) {
      d.orders += 1;
      if (!RELEASED.has(o.status)) d.revenue += o.total;
    }
    if (RELEASED.has(o.status)) continue;
    for (const i of o.items) {
      const p = products.get(i.productId) ?? { name: i.name, quantity: 0, amount: 0 };
      p.quantity += i.quantity;
      p.amount += i.total;
      products.set(i.productId, p);
    }
  }
  const count = inRange.length;
  const visitors = visits.reduce((s, v) => s + v.visitors, 0);
  const views = visits.reduce((s, v) => s + v.views, 0);
  const confirmed = inRange.filter((o) => CONFIRMED_OR_LATER.has(o.status) || o.history.some((h) => CONFIRMED_OR_LATER.has(h.status))).length;
  const delivered = byStatus.delivered;
  const active = inRange.filter((o) => !RELEASED.has(o.status));
  const rate = (a: number, b: number) => (b ? a / b : null);
  return {
    currency: settings.currency,
    range,
    visitors,
    views,
    orders: count,
    conversionRate: rate(count, visitors),
    confirmationRate: rate(confirmed, count),
    deliveryRate: rate(delivered.count, confirmed),
    /** Encaissé : commandes livrées. */
    revenue: delivered.amount,
    /** Commandes en cours (hors annulées et retournées). */
    pipeline: active.reduce((s, o) => s + o.total, 0),
    averageOrder: active.length ? Math.round(active.reduce((s, o) => s + o.total, 0) / active.length) : 0,
    byStatus,
    byDay: [...byDay.values()],
    topProducts: [...products.values()].sort((a, b) => b.amount - a.amount).slice(0, 5),
    team: teamConfirmations(inRange, await repo.listMembers(project.workspaceId)),
    toConfirm: inRange.filter((o) => o.status === "pending").length,
    duplicates: inRange.filter((o) => o.flags?.includes("doublon")).length,
  };
}

// ---------------------------------------------------------------- visites

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|headless|lighthouse|pingdom|curl|wget|python|node-fetch/i;

/** Visite d'un site publié : condensat quotidien, sans adresse IP ni cookie. */
export async function recordVisit(projectId: string, ctx: { ip: string; userAgent: string }): Promise<void> {
  if (!ctx.userAgent || BOT.test(ctx.userAgent)) return;
  if (!rateLimit(`visit:${ctx.ip}`, 120, 60_000)) return;
  const repo = await getRepo();
  const project = /^[0-9a-f-]{36}$/i.test(projectId) ? await repo.getProject(projectId) : null;
  if (!project) return;
  const publication = await repo.getPublication(project.id);
  if (publication?.status !== "live") return;
  const settings = await storeSettings(project.id);
  const day = dayIn(new Date(), settings.timezone);
  const salt = process.env.VISIT_SALT || process.env.DATA_ENCRYPTION_KEY || "batik";
  const hash = createHash("sha256").update(`${salt}|${project.id}|${day}|${ctx.ip}|${ctx.userAgent}`).digest("base64url").slice(0, 22);
  await repo.recordVisit(project.id, day, hash);
}

// ---------------------------------------------------------------- confirmation

const callSchema = z.object({
  outcome: z.enum(["unreachable", "callback"]),
  callbackAt: z.string().datetime({ offset: true }).nullable().default(null),
  note: z.string().trim().max(500).default(""),
});

/** Appel sans confirmation : injoignable, ou à rappeler à une heure donnée. */
export async function recordCall(user: User, projectId: string, orderId: string, input: unknown): Promise<Order> {
  const { project } = await requireProject(projectId, user.id, "editor");
  const order = await orderOf(project, orderId);
  const parsed = callSchema.safeParse(input);
  if (!parsed.success) throw new HttpError(400, "Appel invalide.");
  const now = new Date().toISOString();
  const c = order.confirmation ?? {};
  const confirmation = { attempts: (c.attempts ?? 0) + 1, lastAttemptAt: now, outcome: parsed.data.outcome, callbackAt: parsed.data.outcome === "callback" ? parsed.data.callbackAt : null };
  const label = parsed.data.outcome === "unreachable" ? "Injoignable" : "À rappeler";
  const notes = [...order.notes, { at: now, by: user.id, text: parsed.data.note ? `${label} — ${parsed.data.note}` : label }].slice(-50);
  const repo = await getRepo();
  return (await repo.updateOrder(order.id, { confirmation, notes, ...(order.assignee ? {} : { assignee: user.id }) }))!;
}

export async function addOrderNote(user: User, projectId: string, orderId: string, text: string): Promise<Order> {
  const { project } = await requireProject(projectId, user.id, "editor");
  const order = await orderOf(project, orderId);
  const clean = text.trim().slice(0, 500);
  if (!clean) throw new HttpError(400, "Note vide.");
  const repo = await getRepo();
  return (await repo.updateOrder(order.id, { notes: [...order.notes, { at: new Date().toISOString(), by: user.id, text: clean }].slice(-50) }))!;
}

/** Confie la commande à un membre de l'équipe (éditeur ou propriétaire). */
export async function assignOrders(user: User, projectId: string, orderIds: string[], assignee: string | null): Promise<number> {
  const { project } = await requireProject(projectId, user.id, "editor");
  const repo = await getRepo();
  if (assignee) {
    const member = await repo.getMembership(project.workspaceId, assignee);
    if (!member || member.role === "viewer") throw new HttpError(400, "Cette personne ne peut pas traiter les commandes.");
  }
  let count = 0;
  for (const id of orderIds.slice(0, 500)) {
    const order = await orderOf(project, id);
    await repo.updateOrder(order.id, { assignee });
    count++;
  }
  return count;
}

/** Livreur d'une ou plusieurs commandes. */
export async function setOrdersCourier(user: User, projectId: string, orderIds: string[], courierId: string | null): Promise<number> {
  const { project } = await requireProject(projectId, user.id, "editor");
  const repo = await getRepo();
  if (courierId && !(await repo.listCouriers(project.id)).some((c) => c.id === courierId && c.active)) throw new HttpError(404, "Livreur introuvable.");
  let count = 0;
  for (const id of orderIds.slice(0, 500)) {
    const order = await orderOf(project, id);
    await repo.updateOrder(order.id, { courierId });
    count++;
  }
  return count;
}

export async function setOrdersStatus(user: User, projectId: string, orderIds: string[], status: OrderStatus, defer: Defer): Promise<number> {
  let count = 0;
  for (const id of orderIds.slice(0, 500)) {
    await setOrderStatus(user, projectId, id, status, defer);
    count++;
  }
  return count;
}

/** Historique du client (même numéro) : commandes livrées, refusées, en cours. */
export async function customerHistory(user: User, projectId: string, orderId: string) {
  const { project } = await requireProject(projectId, user.id, "viewer");
  const order = await orderOf(project, orderId);
  const repo = await getRepo();
  const others = (await repo.ordersByPhone(project.id, order.phoneKey, 100)).filter((o) => o.id !== order.id);
  const settings = await storeSettings(project.id);
  return {
    total: others.length,
    delivered: others.filter((o) => o.status === "delivered").length,
    refused: others.filter((o) => o.status === "cancelled" || o.status === "returned").length,
    open: others.filter((o) => !RELEASED.has(o.status) && o.status !== "delivered").length,
    blocked: Boolean(order.phoneKey) && settings.protection.blockedPhones.includes(order.phoneKey),
    recent: others.slice(0, 5).map((o) => ({ id: o.id, number: o.number, status: o.status, total: o.total, createdAt: o.createdAt })),
  };
}

/** Bloque ou débloque le numéro d'une commande (les prochaines commandes en ligne de ce numéro sont refusées). */
export async function setPhoneBlocked(user: User, projectId: string, orderId: string, blocked: boolean): Promise<boolean> {
  const { project } = await requireProject(projectId, user.id, "editor");
  const order = await orderOf(project, orderId);
  if (!order.phoneKey) throw new HttpError(400, "Numéro absent.");
  const settings = await storeSettings(project.id);
  const list = new Set(settings.protection.blockedPhones);
  if (blocked) list.add(order.phoneKey);
  else list.delete(order.phoneKey);
  await updateStoreSettings(user, project.id, { ...settings, protection: { ...settings.protection, blockedPhones: [...list] } });
  return blocked;
}

/** Confirmations et annulations par membre de l'équipe sur la période. */
export function teamConfirmations(orders: Order[], members: { userId: string; name: string }[]) {
  const stats = new Map(members.map((m) => [m.userId, { userId: m.userId, name: m.name, confirmed: 0, cancelled: 0, calls: 0 }]));
  for (const o of orders) {
    for (const h of o.history) {
      const s = h.by ? stats.get(h.by) : undefined;
      if (!s) continue;
      if (h.status === "confirmed") s.confirmed++;
      if (h.status === "cancelled") s.cancelled++;
    }
    for (const n of o.notes) {
      const s = n.by ? stats.get(n.by) : undefined;
      if (s && /^(Injoignable|À rappeler)/.test(n.text)) s.calls++;
    }
  }
  return [...stats.values()].filter((s) => s.confirmed + s.cancelled + s.calls > 0);
}
