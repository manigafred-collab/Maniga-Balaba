import type { SiteConfig } from "@/site/schema";
import type {
  AICall,
  Asset,
  AuditEntry,
  AuthToken,
  Courier,
  CreditEntry,
  DiscountCode,
  Domain,
  FormSubmission,
  GenerationJob,
  Invitation,
  Membership,
  MemberInfo,
  Order,
  OrderStatus,
  Payment,
  PlatformRole,
  Product,
  Project,
  ProjectVersion,
  Publication,
  PushSubscriptionRecord,
  Remittance,
  Report,
  Session,
  Store,
  Subscription,
  User,
  VersionSource,
  VisitDay,
  Workspace,
} from "./types";

export type NewOrder = Omit<Order, "id" | "number" | "createdAt" | "updatedAt" | "confirmation" | "notes" | "assignee" | "courierId"> &
  Partial<Pick<Order, "confirmation" | "notes" | "assignee" | "courierId">>;

export interface OrderQuery {
  status?: OrderStatus;
  /** Recherche : numéro, nom, téléphone, ville. */
  query?: string;
  since?: Date;
  until?: Date;
  courierId?: string;
  ids?: string[];
  /** File de confirmation : commandes en attente, rappels dus d'abord. */
  queue?: boolean;
  limit: number;
  offset: number;
}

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
  updateUser(id: string, patch: Partial<Pick<User, "email" | "name" | "passwordHash" | "emailVerifiedAt" | "platformRole" | "disabled">>): Promise<void>;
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
  listMembers(workspaceId: string): Promise<MemberInfo[]>;
  /** Ajoute ou met à jour le rôle d'un membre. */
  setMember(workspaceId: string, userId: string, role: Membership["role"]): Promise<void>;
  removeMember(workspaceId: string, userId: string): Promise<void>;
  renameWorkspace(workspaceId: string, name: string): Promise<void>;

  createInvitation(input: Omit<Invitation, "id" | "createdAt" | "acceptedAt">): Promise<Invitation>;
  listInvitations(workspaceId: string): Promise<Invitation[]>;
  getInvitationByTokenHash(tokenHash: string): Promise<Invitation | null>;
  /** Marque l'invitation acceptée si elle est encore valable ; null sinon. */
  acceptInvitation(id: string): Promise<Invitation | null>;
  deleteInvitation(id: string): Promise<void>;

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

  // Boutique
  getStore(projectId: string): Promise<Store | null>;
  upsertStore(input: { projectId: string; workspaceId: string; settings?: unknown; secrets?: Record<string, string> }): Promise<Store>;

  createProduct(input: Omit<Product, "id" | "position" | "createdAt" | "updatedAt">): Promise<Product>;
  /** Lance PRODUCT_SLUG_TAKEN si l'adresse est déjà utilisée dans ce site. */
  updateProduct(id: string, patch: Partial<Omit<Product, "id" | "projectId" | "workspaceId" | "createdAt" | "updatedAt">>): Promise<Product | null>;
  getProduct(id: string): Promise<Product | null>;
  getProductBySlug(projectId: string, slug: string): Promise<Product | null>;
  listProducts(projectId: string, options?: { activeOnly?: boolean }): Promise<Product[]>;
  deleteProduct(id: string): Promise<void>;
  /** Ajoute (delta > 0) ou retire du stock ; ignoré si le stock n'est pas suivi. */
  adjustStock(productId: string, delta: number): Promise<void>;

  /**
   * Enregistre une commande en une seule opération : numéro suivant du site,
   * décrément du stock (OUT_OF_STOCK si insuffisant) et utilisation du code promo
   * (DISCOUNT_EXHAUSTED si sa limite est atteinte entre-temps).
   */
  createOrder(input: NewOrder, effects: { stock: { productId: string; quantity: number }[]; discountId: string | null }): Promise<Order>;
  getOrder(id: string): Promise<Order | null>;
  listOrders(projectId: string, query: OrderQuery): Promise<{ orders: Order[]; total: number }>;
  updateOrder(id: string, patch: Partial<Pick<Order, "status" | "paid" | "customer" | "history" | "confirmation" | "notes" | "flags" | "assignee" | "courierId">>): Promise<Order | null>;
  /** Commandes d'un même client (même fin de numéro), les plus récentes d'abord. */
  ordersByPhone(projectId: string, phoneKey: string, limit: number): Promise<Order[]>;

  createCourier(input: Omit<Courier, "id" | "createdAt" | "active">): Promise<Courier>;
  listCouriers(projectId: string): Promise<Courier[]>;
  updateCourier(id: string, patch: Partial<Pick<Courier, "name" | "phone" | "active">>): Promise<Courier | null>;
  addRemittance(input: Omit<Remittance, "id" | "createdAt">): Promise<Remittance>;
  listRemittances(projectId: string, courierId?: string): Promise<Remittance[]>;

  savePushSubscription(input: Omit<PushSubscriptionRecord, "id" | "createdAt">): Promise<void>;
  deletePushSubscription(endpoint: string): Promise<void>;
  listPushSubscriptions(userIds: string[]): Promise<PushSubscriptionRecord[]>;

  /** Enregistre l'envoi d'un message d'accueil ; false s'il avait déjà été envoyé. */
  markOnboarding(userId: string, kind: string): Promise<boolean>;
  onboardingKinds(userId: string): Promise<string[]>;
  deleteOnboarding(userId: string, kind: string): Promise<void>;
  listRecentUsers(since: Date, limit: number): Promise<User[]>;

  /** Secret de la plateforme : écrit seulement s'il n'existe pas encore ; renvoie la valeur gardée. */
  platformSecret(name: string, create: () => string): Promise<string>;

  createDiscount(input: Omit<DiscountCode, "id" | "usedCount" | "createdAt">): Promise<DiscountCode>;
  updateDiscount(id: string, patch: Partial<Omit<DiscountCode, "id" | "projectId" | "usedCount" | "createdAt">>): Promise<DiscountCode | null>;
  listDiscounts(projectId: string): Promise<DiscountCode[]>;
  getDiscountByCode(projectId: string, code: string): Promise<DiscountCode | null>;
  deleteDiscount(id: string): Promise<void>;

  recordVisit(projectId: string, day: string, visitorHash: string): Promise<void>;
  visitStats(projectId: string, sinceDay: string): Promise<VisitDay[]>;
}

export type { PlatformRole };
