import { createHash } from "node:crypto";
import { COUNTRIES, toDecimal, type CountryCode } from "@/commerce/money";
import type { Order } from "@/server/db/types";

// API Conversions de Meta : l'achat est envoyé depuis le serveur, avec le même
// identifiant d'événement que le pixel du navigateur (Meta dédoublonne).
// Les données personnelles sont normalisées puis hachées (SHA-256) avant envoi.

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

/** Pays où le 0 initial d'un numéro national disparaît dans le format international. */
const TRUNK_ZERO = new Set<CountryCode>(["FR", "BE", "MA", "TN", "DZ", "NG", "GH", "KE", "RW", "CD", "BI"]);

export function normalizePhone(raw: string, country: CountryCode): string {
  let digits = raw.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return digits.slice(1).replace(/\D/g, "");
  if (digits.startsWith("00")) return digits.slice(2);
  digits = digits.replace(/\D/g, "");
  const dial = COUNTRIES[country].dial;
  if (digits.startsWith(dial) && digits.length > dial.length + 7) return digits;
  if (TRUNK_ZERO.has(country) && digits.startsWith("0")) digits = digits.slice(1);
  return `${dial}${digits}`;
}

export interface BrowserContext {
  ip: string;
  userAgent: string;
  fbp?: string;
  fbc?: string;
  pageUrl?: string;
}

export function purchaseEvent(order: Order, country: CountryCode, browser: BrowserContext | null) {
  const user: Record<string, unknown> = {
    ph: [sha256(normalizePhone(order.customer.phone, country))],
    country: [sha256(country.toLowerCase())],
  };
  if (order.customer.email) user.em = [sha256(order.customer.email.trim().toLowerCase())];
  if (order.customer.city) user.ct = [sha256(order.customer.city.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, ""))];
  const [first, ...rest] = order.customer.name.trim().toLowerCase().split(/\s+/);
  if (first) user.fn = [sha256(first)];
  if (rest.length) user.ln = [sha256(rest.join(" "))];
  if (browser) {
    if (browser.ip) user.client_ip_address = browser.ip;
    if (browser.userAgent) user.client_user_agent = browser.userAgent;
    if (browser.fbp) user.fbp = browser.fbp;
    if (browser.fbc) user.fbc = browser.fbc;
  }
  return {
    event_name: "Purchase",
    event_time: Math.floor(Date.now() / 1000),
    event_id: order.eventId,
    action_source: "website",
    ...(browser?.pageUrl ? { event_source_url: browser.pageUrl } : {}),
    user_data: user,
    custom_data: {
      currency: order.currency,
      value: toDecimal(order.total, order.currency),
      content_type: "product",
      content_ids: order.items.map((i) => i.productId),
      num_items: order.items.reduce((s, i) => s + i.quantity, 0),
      order_id: String(order.number),
    },
  };
}

export async function sendMetaPurchase(input: { pixelId: string; token: string; order: Order; country: CountryCode; browser: BrowserContext | null }): Promise<boolean> {
  const version = process.env.META_GRAPH_VERSION || "v24.0";
  const body: Record<string, unknown> = { data: [purchaseEvent(input.order, input.country, input.browser)] };
  if (process.env.META_TEST_EVENT_CODE) body.test_event_code = process.env.META_TEST_EVENT_CODE;
  try {
    const response = await fetch(`https://graph.facebook.com/${version}/${input.pixelId}/events`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${input.token}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) console.error("[meta] événement refusé", response.status, (await response.text()).slice(0, 300));
    return response.ok;
  } catch (error) {
    console.error("[meta] envoi impossible", error instanceof Error ? error.message : error);
    return false;
  }
}
