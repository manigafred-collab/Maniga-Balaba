import { COUNTRIES, type CountryCode } from "./money";
import type { StoreSettings } from "./settings";

// Ce que le site publié reçoit de la boutique : produits en vente et réglages
// publics. Ni stock exact, ni brouillons, ni secrets.

export interface PublicProduct {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  compareAtPrice: number | null;
  images: string[];
  options: { name: string; values: string[] }[];
  offers: { quantity: number; price: number; label: string }[];
  available: boolean;
  category: string;
}

export interface ShopConfig {
  projectId: string;
  currency: string;
  dial: string;
  orderForm: StoreSettings["orderForm"];
  shipping: StoreSettings["shipping"];
  timer: StoreSettings["timer"];
  pixels: { metaPixelId: string; tiktokPixelId: string; purchaseOnOrder: boolean };
}

export interface Catalog {
  products: PublicProduct[];
  shop: ShopConfig;
}

export function shopConfig(projectId: string, settings: StoreSettings): ShopConfig {
  return {
    projectId,
    currency: settings.currency,
    dial: COUNTRIES[settings.country as CountryCode]?.dial ?? "",
    orderForm: settings.orderForm,
    shipping: settings.shipping,
    timer: settings.timer,
    pixels: { metaPixelId: settings.pixels.metaPixelId, tiktokPixelId: settings.pixels.tiktokPixelId, purchaseOnOrder: settings.pixels.metaPurchaseOn === "order" },
  };
}
