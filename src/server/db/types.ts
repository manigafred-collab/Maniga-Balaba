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
