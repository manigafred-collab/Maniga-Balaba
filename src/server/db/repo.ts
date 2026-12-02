import type { SiteConfig } from "@/site/schema";
import type {
  AICall,
  Asset,
  AuditEntry,
  AuthToken,
  CreditEntry,
  Domain,
  FormSubmission,
  GenerationJob,
  Membership,
  Payment,
  PlatformRole,
  Project,
  ProjectVersion,
  Publication,
  Report,
  Session,
  Subscription,
  User,
  VersionSource,
  Workspace,
} from "./types";

/**
 * Accès aux données. Deux implémentations partagent ce contrat :
 * PostgreSQL (production, tests d'intégration) et mémoire (développement sans
 * base, tests unitaires). Les contrôles d'autorisation se font dans les services,
 * jamais ici : le dépôt fait ce qu'on lui demande.
 */
export interface Repository {
  kind: "postgres" | "memory";

  // Utilisateurs et sessions
  createUser(input: { email: string; name: string; passwordHash: string }): Promise<User>;
  getUserById(id: string): Promise<User | null>;
  getUserByEmail(email: string): Promise<User | null>;
  updateUser(id: string, patch: Partial<Pick<User, "name" | "passwordHash" | "emailVerifiedAt" | "platformRole" | "disabled">>): Promise<void>;
  listUsers(options: { query?: string; limit: number; offset: number }): Promise<{ users: User[]; total: number }>;

  createSession(input: { userId: string; tokenHash: string; expiresAt: Date; userAgent: string }): Promise<Session>;
  getSessionByTokenHash(tokenHash: string): Promise<Session | null>;
  deleteSession(id: string): Promise<void>;
  deleteUserSessions(userId: string, exceptSessionId?: string): Promise<number>;

  createAuthToken(input: { userId: string; kind: AuthToken["kind"]; tokenHash: string; expiresAt: Date }): Promise<void>;
  /** Consomme un jeton valide (non utilisé, non expiré) en une seule opération. */
  consumeAuthToken(tokenHash: string, kind: AuthToken["kind"]): Promise<AuthToken | null>;

  // Espaces de travail
  createWorkspaceWithOwner(name: string, ownerId: string): Promise<Workspace>;
  listWorkspacesForUser(userId: string): Promise<(Workspace & { role: Membership["role"] })[]>;
  getMembership(workspaceId: string, userId: string): Promise<Membership | null>;

  // Projets et versions
  createProject(input: { workspaceId: string; name: string; sector: string; config: SiteConfig; createdBy: string }): Promise<Project>;
  getProject(id: string): Promise<Project | null>;
  listProjects(workspaceId: string): Promise<Project[]>;
  listAllProjects(options: { limit: number; offset: number }): Promise<{ projects: Project[]; total: number }>;
  /** Mise à jour du brouillon ; refusée si `expectedUpdatedAt` ne correspond plus (modification concurrente). */
  updateProjectConfig(id: string, config: SiteConfig, expectedUpdatedAt?: Date): Promise<Project | null>;
  renameProject(id: string, name: string): Promise<void>;
  softDeleteProject(id: string): Promise<void>;

  createVersion(input: { projectId: string; config: SiteConfig; label: string; source: VersionSource; createdBy: string }): Promise<ProjectVersion>;
  getVersion(id: string): Promise<ProjectVersion | null>;
  listVersions(projectId: string): Promise<Omit<ProjectVersion, "config">[]>;

  // Générations et coûts IA
  createJob(input: Omit<GenerationJob, "id" | "status" | "metrics" | "error" | "createdAt" | "finishedAt">): Promise<GenerationJob>;
  finishJob(id: string, status: "succeeded" | "failed", metrics: GenerationJob["metrics"], error?: string): Promise<void>;
  setJobProject(id: string, projectId: string): Promise<void>;
  listJobs(options: { workspaceId?: string; since?: Date; limit: number }): Promise<GenerationJob[]>;
  recordAICalls(calls: Omit<AICall, "id" | "createdAt">[]): Promise<void>;
  listAICalls(options: { workspaceId?: string; since?: Date; limit: number }): Promise<AICall[]>;
  /** Total des appels IA réels (hors simulation) depuis une date, toutes entreprises confondues. */
  aiUsageSince(since: Date): Promise<{ calls: number; costUsd: number }>;

  // Publication et domaines
  getPublication(projectId: string): Promise<Publication | null>;
  getPublicationBySubdomain(subdomain: string): Promise<Publication | null>;
  upsertPublication(input: Omit<Publication, "publishedAt" | "updatedAt" | "error">): Promise<Publication>;
  setPublicationStatus(projectId: string, status: Publication["status"], error?: string | null): Promise<void>;

  addDomain(input: { projectId: string; workspaceId: string; hostname: string; verificationToken: string }): Promise<Domain>;
  listDomains(projectId: string): Promise<Domain[]>;
  getDomain(id: string): Promise<Domain | null>;
  getDomainByHostname(hostname: string): Promise<Domain | null>;
  updateDomain(id: string, patch: Partial<Pick<Domain, "status" | "lastCheckedAt" | "verifiedAt">>): Promise<void>;
  deleteDomain(id: string): Promise<void>;

  // Fichiers
  createAsset(input: Omit<Asset, "id" | "createdAt">): Promise<Asset>;
  listAssets(workspaceId: string): Promise<Asset[]>;
  workspaceStorageBytes(workspaceId: string): Promise<number>;

  // Facturation et crédits
  getSubscription(workspaceId: string): Promise<Subscription | null>;
  upsertSubscription(input: Omit<Subscription, "updatedAt">): Promise<void>;
  /** Idempotent : un même identifiant de paiement n'est enregistré qu'une fois. */
  recordPayment(input: Omit<Payment, "id" | "createdAt">): Promise<{ payment: Payment; created: boolean }>;
  listPayments(workspaceId: string): Promise<Payment[]>;
  addCreditEntry(input: Omit<CreditEntry, "id" | "createdAt">): Promise<{ created: boolean }>;
  creditBalance(workspaceId: string): Promise<number>;
  listCreditEntries(workspaceId: string, limit: number): Promise<CreditEntry[]>;

  // Journal d'audit, formulaires, signalements
  audit(entry: Omit<AuditEntry, "id" | "createdAt">): Promise<void>;
  listAudit(options: { workspaceId?: string; limit: number }): Promise<AuditEntry[]>;
  createSubmission(input: Omit<FormSubmission, "id" | "createdAt">): Promise<void>;
  listSubmissions(projectId: string): Promise<FormSubmission[]>;
  createReport(input: Omit<Report, "id" | "createdAt" | "status">): Promise<void>;
  listReports(status?: Report["status"]): Promise<Report[]>;
  closeReport(id: string): Promise<void>;
}

export type { PlatformRole };
