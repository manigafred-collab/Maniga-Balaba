"use client";

import { useEffect } from "react";
import type { PublicProduct } from "@/commerce/catalog";
import { toDecimal } from "@/commerce/money";
import { track } from "./tracking";

/** Événement « produit consulté » pour les pixels (après leur chargement). */
export function ViewContent({ product, currency }: { product: PublicProduct; currency: string }) {
  useEffect(() => {
    const timer = setTimeout(() => track("ViewContent", { value: toDecimal(product.price, currency), currency, contentId: product.id, contentName: product.name }), 300);
    return () => clearTimeout(timer);
  }, [product, currency]);
  return null;
}
