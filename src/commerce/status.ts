import type { OrderStatus } from "@/server/db/types";

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Nouvelle",
  confirmed: "Confirmée",
  shipped: "Expédiée",
  delivered: "Livrée",
  cancelled: "Annulée",
  returned: "Retournée",
};

/** Commandes qui ne sortent plus de stock (annulées, retournées). */
export const RELEASED: ReadonlySet<OrderStatus> = new Set(["cancelled", "returned"]);

/** Commandes confirmées ou plus avancées. */
export const CONFIRMED_OR_LATER: ReadonlySet<OrderStatus> = new Set(["confirmed", "shipped", "delivered"]);
