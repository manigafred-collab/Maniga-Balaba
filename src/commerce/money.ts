// Monnaies et pays des boutiques. Les montants sont stockés en entiers, dans la
// plus petite unité de la monnaie (1 FCFA, 1 centime d'euro…) : jamais de
// nombres à virgule pour de l'argent.

export const CURRENCIES = {
  XOF: { label: "Franc CFA (UEMOA)", exponent: 0 },
  XAF: { label: "Franc CFA (CEMAC)", exponent: 0 },
  GNF: { label: "Franc guinéen", exponent: 0 },
  CDF: { label: "Franc congolais", exponent: 2 },
  RWF: { label: "Franc rwandais", exponent: 0 },
  BIF: { label: "Franc burundais", exponent: 0 },
  MAD: { label: "Dirham marocain", exponent: 2 },
  TND: { label: "Dinar tunisien", exponent: 3 },
  DZD: { label: "Dinar algérien", exponent: 2 },
  NGN: { label: "Naira", exponent: 2 },
  GHS: { label: "Cedi", exponent: 2 },
  KES: { label: "Shilling kényan", exponent: 2 },
  EUR: { label: "Euro", exponent: 2 },
  USD: { label: "Dollar américain", exponent: 2 },
  CAD: { label: "Dollar canadien", exponent: 2 },
} as const;

export type CurrencyCode = keyof typeof CURRENCIES;
export const CURRENCY_CODES = Object.keys(CURRENCIES) as [CurrencyCode, ...CurrencyCode[]];

export const COUNTRIES = {
  CI: { label: "Côte d'Ivoire", currency: "XOF", timezone: "Africa/Abidjan", dial: "225" },
  SN: { label: "Sénégal", currency: "XOF", timezone: "Africa/Dakar", dial: "221" },
  ML: { label: "Mali", currency: "XOF", timezone: "Africa/Bamako", dial: "223" },
  BF: { label: "Burkina Faso", currency: "XOF", timezone: "Africa/Ouagadougou", dial: "226" },
  BJ: { label: "Bénin", currency: "XOF", timezone: "Africa/Porto-Novo", dial: "229" },
  TG: { label: "Togo", currency: "XOF", timezone: "Africa/Lome", dial: "228" },
  NE: { label: "Niger", currency: "XOF", timezone: "Africa/Niamey", dial: "227" },
  GW: { label: "Guinée-Bissau", currency: "XOF", timezone: "Africa/Bissau", dial: "245" },
  CM: { label: "Cameroun", currency: "XAF", timezone: "Africa/Douala", dial: "237" },
  GA: { label: "Gabon", currency: "XAF", timezone: "Africa/Libreville", dial: "241" },
  CG: { label: "Congo", currency: "XAF", timezone: "Africa/Brazzaville", dial: "242" },
  TD: { label: "Tchad", currency: "XAF", timezone: "Africa/Ndjamena", dial: "235" },
  CF: { label: "Centrafrique", currency: "XAF", timezone: "Africa/Bangui", dial: "236" },
  GQ: { label: "Guinée équatoriale", currency: "XAF", timezone: "Africa/Malabo", dial: "240" },
  GN: { label: "Guinée", currency: "GNF", timezone: "Africa/Conakry", dial: "224" },
  CD: { label: "RD Congo", currency: "CDF", timezone: "Africa/Kinshasa", dial: "243" },
  RW: { label: "Rwanda", currency: "RWF", timezone: "Africa/Kigali", dial: "250" },
  BI: { label: "Burundi", currency: "BIF", timezone: "Africa/Bujumbura", dial: "257" },
  MA: { label: "Maroc", currency: "MAD", timezone: "Africa/Casablanca", dial: "212" },
  TN: { label: "Tunisie", currency: "TND", timezone: "Africa/Tunis", dial: "216" },
  DZ: { label: "Algérie", currency: "DZD", timezone: "Africa/Algiers", dial: "213" },
  NG: { label: "Nigeria", currency: "NGN", timezone: "Africa/Lagos", dial: "234" },
  GH: { label: "Ghana", currency: "GHS", timezone: "Africa/Accra", dial: "233" },
  KE: { label: "Kenya", currency: "KES", timezone: "Africa/Nairobi", dial: "254" },
  FR: { label: "France", currency: "EUR", timezone: "Europe/Paris", dial: "33" },
  BE: { label: "Belgique", currency: "EUR", timezone: "Europe/Brussels", dial: "32" },
  CA: { label: "Canada", currency: "CAD", timezone: "America/Toronto", dial: "1" },
  US: { label: "États-Unis", currency: "USD", timezone: "America/New_York", dial: "1" },
} as const satisfies Record<string, { label: string; currency: CurrencyCode; timezone: string; dial: string }>;

export type CountryCode = keyof typeof COUNTRIES;
export const COUNTRY_CODES = Object.keys(COUNTRIES) as [CountryCode, ...CountryCode[]];

export function exponentOf(currency: string): number {
  return (CURRENCIES as Record<string, { exponent: number }>)[currency]?.exponent ?? 2;
}

/** « 12 500 » ou « 12,50 » saisi par l'utilisateur → montant entier en plus petite unité. */
export function toMinor(input: string | number, currency: string): number | null {
  const raw = typeof input === "number" ? String(input) : input.replace(/[\s  ]/g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(raw)) return null;
  const exp = exponentOf(currency);
  const [whole, frac = ""] = raw.split(".");
  if (frac.length > exp && /[1-9]/.test(frac.slice(exp))) return null;
  const value = Number(whole) * 10 ** exp + Number((frac + "0".repeat(exp)).slice(0, exp) || 0);
  return Number.isSafeInteger(value) ? value : null;
}

/** Montant entier → valeur lisible pour un champ de saisie (« 12500 », « 12.50 »). */
export function fromMinor(amount: number, currency: string): string {
  const exp = exponentOf(currency);
  if (exp === 0) return String(amount);
  return (amount / 10 ** exp).toFixed(exp);
}

/** Affichage localisé : « 12 500 F CFA », « 12,50 € ». */
export function formatMoney(amount: number, currency: string, locale = "fr-FR"): string {
  const exp = exponentOf(currency);
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: exp, maximumFractionDigits: exp }).format(amount / 10 ** exp);
  } catch {
    return `${(amount / 10 ** exp).toFixed(exp)} ${currency}`;
  }
}

/** Montant décimal pour les API externes (Meta, TikTok) : 12500 → 12500, 1250 centimes → 12.5. */
export function toDecimal(amount: number, currency: string): number {
  return amount / 10 ** exponentOf(currency);
}

export function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("fr-FR", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** Jour calendaire (AAAA-MM-JJ) d'une date dans un fuseau donné. */
export function dayIn(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}
