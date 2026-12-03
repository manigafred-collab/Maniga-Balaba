import type { DiscountCode, OrderItem, Product } from "@/server/db/types";
import type { StoreSettings } from "./settings";

// Calcul des montants d'une commande. Toujours fait côté serveur à partir des
// fiches produits : le prix envoyé par le navigateur n'est jamais utilisé.

export class PricingError extends Error {}

/** Prix d'une ligne : offre par quantité si la quantité correspond exactement, sinon prix unitaire. */
export function priceLine(product: Pick<Product, "price" | "offers">, quantity: number): { total: number; offerLabel: string } {
  const offer = product.offers.find((o) => o.quantity === quantity);
  if (offer) return { total: offer.price, offerLabel: offer.label || `Lot de ${offer.quantity}` };
  return { total: product.price * quantity, offerLabel: "" };
}

/** Vérifie les options choisies (taille, couleur…) contre celles du produit. */
export function checkOptions(product: Pick<Product, "options" | "name">, chosen: Record<string, string>): Record<string, string> {
  const clean: Record<string, string> = {};
  for (const option of product.options) {
    const value = chosen[option.name];
    if (!value) throw new PricingError(`Choisissez : ${option.name.toLowerCase()} (${product.name}).`);
    if (!option.values.includes(value)) throw new PricingError(`${option.name} indisponible pour ${product.name}.`);
    clean[option.name] = value;
  }
  return clean;
}

export function buildItems(products: Product[], lines: { productId: string; quantity: number; options: Record<string, string> }[]): OrderItem[] {
  return lines.map((line) => {
    const product = products.find((p) => p.id === line.productId);
    if (!product || product.status !== "active") throw new PricingError("Un produit de votre commande n'est plus disponible.");
    const { total, offerLabel } = priceLine(product, line.quantity);
    return {
      productId: product.id,
      name: product.name,
      slug: product.slug,
      quantity: line.quantity,
      unitPrice: product.price,
      total,
      options: checkOptions(product, line.options),
      offerLabel,
    };
  });
}

/** Réduction applicable, ou raison du refus. */
export function discountFor(code: DiscountCode | null, subtotal: number, at: Date): { amount: number; problem: string | null } {
  if (!code) return { amount: 0, problem: "Code promo inconnu." };
  if (!code.active) return { amount: 0, problem: "Ce code promo n'est plus actif." };
  if (code.startsAt && at < code.startsAt) return { amount: 0, problem: "Ce code promo n'est pas encore valable." };
  if (code.endsAt && at > code.endsAt) return { amount: 0, problem: "Ce code promo a expiré." };
  if (code.maxUses !== null && code.usedCount >= code.maxUses) return { amount: 0, problem: "Ce code promo a atteint sa limite d'utilisation." };
  if (subtotal < code.minTotal) return { amount: 0, problem: "Le montant minimum pour ce code promo n'est pas atteint." };
  const amount = code.type === "percent" ? Math.floor((subtotal * code.value) / 100) : Math.min(code.value, subtotal);
  return { amount, problem: null };
}

/** Frais de livraison selon le mode choisi par la boutique. */
export function shippingFor(settings: StoreSettings, city: string, amountAfterDiscount: number): number {
  const { shipping } = settings;
  if (shipping.freeAbove !== null && amountAfterDiscount >= shipping.freeAbove) return 0;
  if (shipping.mode === "free") return 0;
  if (shipping.mode === "flat") return shipping.flatFee;
  const zone = shipping.zones.find((z) => z.name.toLowerCase() === city.trim().toLowerCase());
  if (!zone) throw new PricingError("Choisissez une zone de livraison dans la liste.");
  return zone.fee;
}

export function totals(items: OrderItem[], discount: number, shipping: number) {
  const subtotal = items.reduce((s, i) => s + i.total, 0);
  const applied = Math.min(discount, subtotal);
  return { subtotal, discount: applied, shipping, total: subtotal - applied + shipping };
}
