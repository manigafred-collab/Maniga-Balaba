// Pixels publicitaires (Meta, TikTok) chargés uniquement sur les sites publiés
// qui les ont configurés. Code officiel des deux plateformes, réécrit en TypeScript.

type Fbq = ((...args: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue: unknown[]; push: unknown; loaded: boolean; version: string };
type Ttq = unknown[] & Record<string, unknown> & { track?: (...a: unknown[]) => void; page?: () => void; load?: (id: string) => void };

declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
    ttq?: Ttq;
    TiktokAnalyticsObject?: string;
  }
}

function inject(src: string) {
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

export function loadMetaPixel(id: string) {
  if (!id || window.fbq) return;
  const n = function (...args: unknown[]) {
    if (n.callMethod) n.callMethod(...args);
    else n.queue.push(args);
  } as Fbq;
  n.push = n;
  n.loaded = true;
  n.version = "2.0";
  n.queue = [];
  window.fbq = n;
  window._fbq = n;
  inject("https://connect.facebook.net/en_US/fbevents.js");
  n("init", id);
  n("track", "PageView");
}

export function loadTikTokPixel(id: string) {
  if (!id || window.ttq) return;
  window.TiktokAnalyticsObject = "ttq";
  const ttq = [] as unknown as Ttq;
  window.ttq = ttq;
  const methods = ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie", "holdConsent", "revokeConsent", "grantConsent"];
  const defer = (target: Record<string, unknown> & unknown[], method: string) => {
    target[method] = (...args: unknown[]) => target.push([method, ...args]);
  };
  for (const m of methods) defer(ttq, m);
  ttq.instance = (name: string) => {
    const store = (ttq._i as Record<string, unknown[] & Record<string, unknown>>)[name] ?? ([] as unknown as unknown[] & Record<string, unknown>);
    for (const m of methods) defer(store, m);
    return store;
  };
  ttq.load = (pixel: string) => {
    const url = "https://analytics.tiktok.com/i18n/pixel/events.js";
    const i = ((ttq._i as Record<string, unknown>) ??= {}) as Record<string, unknown[] & { _u?: string }>;
    i[pixel] = Object.assign([], { _u: url });
    ((ttq._t as Record<string, number>) ??= {})[pixel] = Date.now();
    ((ttq._o as Record<string, unknown>) ??= {})[pixel] = {};
    inject(`${url}?sdkid=${encodeURIComponent(pixel)}&lib=ttq`);
  };
  ttq.load(id);
  ttq.page!();
}

export function track(event: "ViewContent" | "InitiateCheckout" | "Purchase", data: { value: number; currency: string; contentId: string; contentName: string; quantity?: number }, eventId?: string) {
  const fbData = { value: data.value, currency: data.currency, content_ids: [data.contentId], content_name: data.contentName, content_type: "product", ...(data.quantity ? { num_items: data.quantity } : {}) };
  try {
    window.fbq?.("track", event, fbData, eventId ? { eventID: eventId } : undefined);
  } catch {
    // pixel indisponible : sans conséquence pour la commande
  }
  const tiktokEvent = event === "Purchase" ? "CompletePayment" : event;
  try {
    window.ttq?.track?.(tiktokEvent, { value: data.value, currency: data.currency, contents: [{ content_id: data.contentId, content_name: data.contentName, quantity: data.quantity ?? 1 }], content_type: "product" }, eventId ? { event_id: eventId } : undefined);
  } catch {
    // idem
  }
}

/** Cookies du pixel Meta, transmis à l'API Conversions pour relier l'achat à la visite. */
export function metaCookies(): { fbp?: string; fbc?: string } {
  const get = (name: string) => document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))?.[1];
  return { fbp: get("_fbp"), fbc: get("_fbc") };
}
