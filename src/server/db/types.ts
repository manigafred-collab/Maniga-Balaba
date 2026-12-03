import type { ExpressMetrics } from "@/engine/express/pipeline";
import type { AICallRecord } from "@/ai/types";
import type { SiteConfig } from "@/site/schema";

// Entités de la plateforme. Toutes les données client sont rattachées à un
// espace de travail (workspace) : c'est la frontière d'isolation entre clients.

export type PlatformRole = "user" | "support" | "admin";
export type MemberRole = "owner" | "editor" | "viewer";

export interface User {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  emailVerifiedAt: Date | null;
  platformRole: PlatformRole;
  disabled: boolean;
  createdAt: Date;
}

export interface Session {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  createdAt: Date;
  userAgent: string;
}

export interface AuthToken {
  id: string;
  userId: string;
  kind: "verify" | "reset";
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
}

export interface Workspace {
  id: string;
  name: string;
  createdAt: Date;
}

export interface Membership {
  workspaceId: string;
  userId: string;
  role: MemberRole;
}

export interface Project {
  id: string;
  workspaceId: string;
  name: string;
  sector: string;
  /** Brouillon courant, enregistré automatiquement. */
  config: SiteConfig;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  /** Suppression douce : jamais d'effacement silencieux. */
  deletedAt: Date | null;
}

export type VersionSource = "generation" | "manual" | "ai_edit" | "restore" | "publish";

export interface ProjectVersion {
  id: string;
  projectId: string;
  number: number;
  config: SiteConfig;
  label: string;
  source: VersionSource;
  createdBy: string;
  createdAt: Date;
}

export interface GenerationJob {
  id: string;
  workspaceId: string;
  projectId: string | null;
  userId: string;
  kind: "express" | "edit";
  prompt: string;
  status: "running" | "succeeded" | "failed";
  metrics: Partial<ExpressMetrics> | null;
  error: string | null;
  createdAt: Date;
  finishedAt: Date | null;
}

export interface AICall extends AICallRecord {
  id: string;
  jobId: string | null;
  workspaceId: string;
  createdAt: Date;
}

export interface Publication {
  projectId: string;
  workspaceId: string;
  subdomain: string;
  versionId: string;
  status: "live" | "unpublished" | "failed";
  publishedAt: Date;
  updatedAt: Date;
  error: string | null;
}

export interface Domain {
  id: string;
  projectId: string;
  workspaceId: string;
  hostname: string;
  verificationToken: string;
  status: "pending" | "verified" | "failed";
  lastCheckedAt: Date | null;
  verifiedAt: Date | null;
  createdAt: Date;
}

export interface Asset {
  id: string;
  workspaceId: string;
  projectId: string | null;
  mime: string;
  size: number;
  storageKey: string;
  url: string;
  createdAt: Date;
}

export interface Subscription {
  workspaceId: string;
  planId: string;
  status: "active" | "past_due" | "canceled";
  provider: string;
  providerRef: string | null;
  currentPeriodEnd: Date | null;
  updatedAt: Date;
}

export interface Payment {
  id: string;
  workspaceId: string;
  provider: string;
  providerRef: string;
  kind: "subscription" | "credits";
  amountMinor: number;
  currency: string;
  status: "paid" | "failed" | "refunded";
  createdAt: Date;
}

export interface CreditEntry {
  id: string;
  workspaceId: string;
  delta: number;
  reason: "monthly_grant" | "generation" | "ai_edit" | "purchase" | "adjustment" | "refund";
  ref: string;
  createdAt: Date;
}

export interface AuditEntry {
  id: string;
  workspaceId: string | null;
  userId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  meta: Record<string, unknown>;
  ip: string;
  createdAt: Date;
}

export interface FormSubmission {
  id: string;
  projectId: string;
  name: string;
  reply: string;
  message: string;
  createdAt: Date;
}

export interface Report {
  id: string;
  projectId: string | null;
  url: string;
  reason: string;
  details: string;
  reporterEmail: string;
  status: "open" | "closed";
  createdAt: Date;
}

// ------------------------------------------------------------------ boutique

export interface Store {
  projectId: string;
  workspaceId: string;
  /** Réglages bruts ; à lire avec readStoreSettings() (valeurs par défaut). */
  settings: unknown;
  /** Secrets (jeton API Conversions…) : jamais envoyés au navigateur. */
  secrets: Record<string, string>;
  updatedAt: Date;
}

export interface ProductOption {
  name: string;
  values: string[];
}

export interface ProductOffer {
  quantity: number;
  price: number;
  label: string;
}

export interface Product {
  id: string;
  projectId: string;
  workspaceId: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  compareAtPrice: number | null;
  images: string[];
  options: ProductOption[];
  offers: ProductOffer[];
  /** null = stock non suivi (illimité). */
  stock: number | null;
  status: "active" | "draft";
  category: string;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

export const ORDER_STATUSES = ["pending", "confirmed", "shipped", "delivered", "cancelled", "returned"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface OrderItem {
  productId: string;
  name: string;
  slug: string;
  quantity: number;
  unitPrice: number;
  total: number;
  options: Record<string, string>;
  offerLabel: string;
}

export interface OrderCustomer {
  name: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  note: string;
  /** Champs personnalisés du formulaire, par libellé. */
  extra: Record<string, string>;
}

export interface Order {
  id: string;
  projectId: string;
  workspaceId: string;
  number: number;
  status: OrderStatus;
  customer: OrderCustomer;
  items: OrderItem[];
  subtotal: number;
  shipping: number;
  discount: number;
  total: number;
  currency: string;
  discountCode: string | null;
  source: "site" | "manual";
  paid: boolean;
  history: { status: OrderStatus; at: string; by: string | null }[];
  /** Identifiant d'événement partagé entre pixel et API Conversions (déduplication). */
  eventId: string;
  /** 8 derniers chiffres du téléphone : historique du client, numéros bloqués. */
  phoneKey: string;
  confirmation: OrderConfirmation;
  notes: { at: string; by: string | null; text: string }[];
  /** Signaux : « doublon » (même numéro, même produit, moins de 24 h). */
  flags: string[];
  /** Membre de l'équipe chargé de confirmer la commande. */
  assignee: string | null;
  courierId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderConfirmation {
  attempts?: number;
  lastAttemptAt?: string;
  outcome?: "unreachable" | "callback" | "";
  callbackAt?: string | null;
}

export interface Courier {
  id: string;
  projectId: string;
  name: string;
  phone: string;
  active: boolean;
  createdAt: Date;
}

export interface Remittance {
  id: string;
  projectId: string;
  courierId: string;
  amount: number;
  note: string;
  createdBy: string | null;
  createdAt: Date;
}

export interface PushSubscriptionRecord {
  id: string;
  userId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent: string;
  createdAt: Date;
}

export interface DiscountCode {
  id: string;
  projectId: string;
  code: string;
  type: "percent" | "fixed";
  value: number;
  minTotal: number;
  maxUses: number | null;
  usedCount: number;
  startsAt: Date | null;
  endsAt: Date | null;
  active: boolean;
  createdAt: Date;
}

export interface VisitDay {
  day: string;
  visitors: number;
  views: number;
}

export interface Invitation {
  id: string;
  workspaceId: string;
  email: string;
  role: "editor" | "viewer";
  tokenHash: string;
  invitedBy: string | null;
  expiresAt: Date;
  acceptedAt: Date | null;
  createdAt: Date;
}

export interface MemberInfo {
  userId: string;
  name: string;
  email: string;
  role: MemberRole;
}
