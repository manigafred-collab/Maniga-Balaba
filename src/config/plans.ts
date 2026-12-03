// Offres commerciales. Les limites sont définies ici ; les PRIX ne sont pas
// inventés : ils se règlent par la variable PLAN_PRICES (voir .env.example) et,
// pour le paiement par carte, par les identifiants de prix Stripe.

export type PlanId = "free" | "starter" | "pro" | "business";

export interface PlanLimits {
  projects: number;
  pagesPerSite: number;
  /** Crédits de génération remis chaque mois (complément jusqu'à ce niveau). */
  monthlyCredits: number;
  customDomains: number;
  removeBadge: boolean;
  versionsKept: number;
  storageMb: number;
  advancedAI: boolean;
  /** Produits par boutique. */
  products: number;
  /** Membres de l'équipe (propriétaire compris). */
  members: number;
}

export interface Plan {
  id: PlanId;
  name: string;
  pitch: string;
  limits: PlanLimits;
}

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: "free",
    name: "Gratuit",
    pitch: "Pour essayer et publier un premier site",
    limits: { projects: 1, pagesPerSite: 5, monthlyCredits: 20, customDomains: 0, removeBadge: false, versionsKept: 10, storageMb: 50, advancedAI: false, products: 30, members: 2 },
  },
  starter: {
    id: "starter",
    name: "Starter",
    pitch: "Pour un site professionnel à votre nom",
    limits: { projects: 3, pagesPerSite: 10, monthlyCredits: 100, customDomains: 1, removeBadge: true, versionsKept: 50, storageMb: 500, advancedAI: false, products: 300, members: 3 },
  },
  pro: {
    id: "pro",
    name: "Pro",
    pitch: "Pour les indépendants et les agences",
    limits: { projects: 10, pagesPerSite: 20, monthlyCredits: 400, customDomains: 5, removeBadge: true, versionsKept: 200, storageMb: 2000, advancedAI: true, products: 2000, members: 10 },
  },
  business: {
    id: "business",
    name: "Business",
    pitch: "Pour les équipes et les gros volumes",
    limits: { projects: 50, pagesPerSite: 20, monthlyCredits: 1500, customDomains: 25, removeBadge: true, versionsKept: 500, storageMb: 10000, advancedAI: true, products: 10000, members: 50 },
  },
};

/** Coût en crédits de chaque action IA. */
export const CREDIT_COSTS = {
  expressGeneration: 5,
  aiEdit: 1,
  productDraft: 1,
} as const;

export interface PlanPrice {
  amount: number;
  currency: string;
  period: "mois" | "an";
}

/** Prix configurés par l'exploitant, ou null tant qu'ils ne sont pas définis. */
export function planPrices(env: NodeJS.ProcessEnv = process.env): Partial<Record<PlanId, PlanPrice>> {
  try {
    const parsed = env.PLAN_PRICES ? (JSON.parse(env.PLAN_PRICES) as Record<string, PlanPrice>) : {};
    const out: Partial<Record<PlanId, PlanPrice>> = {};
    for (const id of Object.keys(PLANS) as PlanId[]) {
      const p = parsed[id];
      if (p && typeof p.amount === "number" && typeof p.currency === "string") out[id] = { amount: p.amount, currency: p.currency, period: p.period === "an" ? "an" : "mois" };
    }
    return out;
  } catch {
    return {};
  }
}

export function isPlanId(value: string): value is PlanId {
  return value in PLANS;
}
