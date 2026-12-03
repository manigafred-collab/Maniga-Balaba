import { randomUUID } from "node:crypto";
import type { Repository } from "./repo";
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
  Order,
  Payment,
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
  Workspace,
} from "./types";

// Implémentation en mémoire : développement sans base de données et tests.
// Les données disparaissent au redémarrage. L'interface l'indique (mode simulé).

interface Tables {
  users: User[];
  sessions: Session[];
  tokens: AuthToken[];
  workspaces: Workspace[];
  members: Membership[];
  projects: Project[];
  versions: ProjectVersion[];
  jobs: GenerationJob[];
  aiCalls: AICall[];
  publications: Publication[];
  domains: Domain[];
  assets: Asset[];
  subscriptions: Subscription[];
  payments: Payment[];
  credits: CreditEntry[];
  audit: AuditEntry[];
  submissions: FormSubmission[];
  reports: Report[];
  stores: (Store & { orderSeq: number })[];
  products: Product[];
  orders: Order[];
  discounts: DiscountCode[];
  visits: { projectId: string; day: string; visitorHash: string; views: number }[];
  invitations: Invitation[];
  couriers: Courier[];
  remittances: Remittance[];
  push: PushSubscriptionRecord[];
  onboarding: { userId: string; kind: string; sentAt: Date }[];
  secrets: Map<string, string>;
}

const emptyTables = (): Tables => ({
  users: [], sessions: [], tokens: [], workspaces: [], members: [], projects: [], versions: [], jobs: [], aiCalls: [],
  publications: [], domains: [], assets: [], subscriptions: [], payments: [], credits: [], audit: [], submissions: [], reports: [],
  stores: [], products: [], orders: [], discounts: [], visits: [], invitations: [],
  couriers: [], remittances: [], push: [], onboarding: [], secrets: new Map(),
});

const clone = <T>(v: T): T => structuredClone(v);

export function createMemoryRepository(): Repository {
  const t = emptyTables();
  const now = () => new Date();

  return {
    kind: "memory",

    async createUser({ email, name, passwordHash }) {
      const normalized = email.trim().toLowerCase();
      if (t.users.some((u) => u.email === normalized)) throw new Error("EMAIL_TAKEN");
      const user: User = { id: randomUUID(), email: normalized, name, passwordHash, emailVerifiedAt: null, platformRole: "user", disabled: false, createdAt: now() };
      t.users.push(user);
      return clone(user);
    },
    async getUserById(id) {
      const u = t.users.find((x) => x.id === id);
      return u ? clone(u) : null;
    },
    async getUserByEmail(email) {
      const u = t.users.find((x) => x.email === email.trim().toLowerCase());
      return u ? clone(u) : null;
    },
    async updateUser(id, patch) {
      const u = t.users.find((x) => x.id === id);
      if (u) Object.assign(u, patch);
    },
    async listUsers({ query, limit, offset }) {
      const q = query?.toLowerCase().trim();
      const all = t.users.filter((u) => !q || u.email.includes(q) || u.name.toLowerCase().includes(q)).sort((a, b) => +b.createdAt - +a.createdAt);
      return { users: clone(all.slice(offset, offset + limit)), total: all.length };
    },

    async createSession({ userId, tokenHash, expiresAt, userAgent }) {
      const s: Session = { id: randomUUID(), userId, tokenHash, expiresAt, userAgent, createdAt: now() };
      t.sessions.push(s);
      return clone(s);
    },
    async getSessionByTokenHash(tokenHash) {
      const s = t.sessions.find((x) => x.tokenHash === tokenHash);
      return s ? clone(s) : null;
    },
    async deleteSession(id) {
      t.sessions = t.sessions.filter((s) => s.id !== id);
    },
    async deleteUserSessions(userId, exceptSessionId) {
      const before = t.sessions.length;
      t.sessions = t.sessions.filter((s) => s.userId !== userId || s.id === exceptSessionId);
      return before - t.sessions.length;
    },

    async createAuthToken({ userId, kind, tokenHash, expiresAt }) {
      t.tokens.push({ id: randomUUID(), userId, kind, tokenHash, expiresAt, usedAt: null });
    },
    async consumeAuthToken(tokenHash, kind) {
      const tok = t.tokens.find((x) => x.tokenHash === tokenHash && x.kind === kind);
      if (!tok || tok.usedAt || tok.expiresAt < now()) return null;
      tok.usedAt = now();
      return clone(tok);
    },

    async createWorkspaceWithOwner(name, ownerId) {
      const ws: Workspace = { id: randomUUID(), name, createdAt: now() };
      t.workspaces.push(ws);
      t.members.push({ workspaceId: ws.id, userId: ownerId, role: "owner" });
      return clone(ws);
    },
    async listWorkspacesForUser(userId) {
      return t.members
        .filter((m) => m.userId === userId)
        .map((m) => ({ ...clone(t.workspaces.find((w) => w.id === m.workspaceId)!), role: m.role }));
    },
    async getMembership(workspaceId, userId) {
      const m = t.members.find((x) => x.workspaceId === workspaceId && x.userId === userId);
      return m ? clone(m) : null;
    },
    async listMembers(workspaceId) {
      return t.members
        .filter((m) => m.workspaceId === workspaceId)
        .map((m) => {
          const u = t.users.find((x) => x.id === m.userId)!;
          return { userId: m.userId, name: u.name, email: u.email, role: m.role };
        });
    },
    async setMember(workspaceId, userId, role) {
      const m = t.members.find((x) => x.workspaceId === workspaceId && x.userId === userId);
      if (m) m.role = role;
      else t.members.push({ workspaceId, userId, role });
    },
    async removeMember(workspaceId, userId) {
      t.members = t.members.filter((x) => !(x.workspaceId === workspaceId && x.userId === userId));
    },
    async renameWorkspace(workspaceId, name) {
      const w = t.workspaces.find((x) => x.id === workspaceId);
      if (w) w.name = name;
    },
    async createInvitation(input) {
      const inv: Invitation = { ...input, id: randomUUID(), acceptedAt: null, createdAt: now() };
      t.invitations.push(inv);
      return clone(inv);
    },
    async listInvitations(workspaceId) {
      return clone(t.invitations.filter((i) => i.workspaceId === workspaceId && !i.acceptedAt && i.expiresAt > now()).sort((a, b) => +b.createdAt - +a.createdAt));
    },
    async getInvitationByTokenHash(tokenHash) {
      const inv = t.invitations.find((i) => i.tokenHash === tokenHash);
      return inv ? clone(inv) : null;
    },
    async acceptInvitation(id) {
      const inv = t.invitations.find((i) => i.id === id);
      if (!inv || inv.acceptedAt || inv.expiresAt < now()) return null;
      inv.acceptedAt = now();
      return clone(inv);
    },
    async deleteInvitation(id) {
      t.invitations = t.invitations.filter((i) => i.id !== id);
    },

    async createProject({ workspaceId, name, sector, config, createdBy }) {
      const p: Project = { id: randomUUID(), workspaceId, name, sector, config: clone(config), createdBy, createdAt: now(), updatedAt: now(), deletedAt: null };
      t.projects.push(p);
      return clone(p);
    },
    async getProject(id) {
      const p = t.projects.find((x) => x.id === id && !x.deletedAt);
      return p ? clone(p) : null;
    },
    async listProjects(workspaceId) {
      return clone(t.projects.filter((p) => p.workspaceId === workspaceId && !p.deletedAt).sort((a, b) => +b.updatedAt - +a.updatedAt));
    },
    async listAllProjects({ limit, offset }) {
      const all = t.projects.filter((p) => !p.deletedAt).sort((a, b) => +b.createdAt - +a.createdAt);
      return { projects: clone(all.slice(offset, offset + limit)), total: all.length };
    },
    async updateProjectConfig(id, config, expectedUpdatedAt) {
      const p = t.projects.find((x) => x.id === id && !x.deletedAt);
      if (!p) return null;
      if (expectedUpdatedAt && +p.updatedAt !== +expectedUpdatedAt) return null;
      p.config = clone(config);
      p.sector = config.identity.sector;
      // Horodatage strictement croissant, même pour deux écritures dans la même milliseconde.
      p.updatedAt = new Date(Math.max(Date.now(), +p.updatedAt + 1));
      return clone(p);
    },
    async renameProject(id, name) {
      const p = t.projects.find((x) => x.id === id);
      if (p) p.name = name;
    },
    async softDeleteProject(id) {
      const p = t.projects.find((x) => x.id === id);
      if (p) p.deletedAt = now();
    },

    async createVersion({ projectId, config, label, source, createdBy }) {
      const number = t.versions.filter((v) => v.projectId === projectId).reduce((m, v) => Math.max(m, v.number), 0) + 1;
      const v: ProjectVersion = { id: randomUUID(), projectId, number, config: clone(config), label, source, createdBy, createdAt: now() };
      t.versions.push(v);
      return clone(v);
    },
    async getVersion(id) {
      const v = t.versions.find((x) => x.id === id);
      return v ? clone(v) : null;
    },
    async listVersions(projectId) {
      return t.versions
        .filter((v) => v.projectId === projectId)
        .sort((a, b) => b.number - a.number)
        .map(({ config: _c, ...rest }) => clone(rest));
    },

    async createJob(input) {
      const j: GenerationJob = { ...input, id: randomUUID(), status: "running", metrics: null, error: null, createdAt: now(), finishedAt: null };
      t.jobs.push(j);
      return clone(j);
    },
    async finishJob(id, status, metrics, error) {
      const j = t.jobs.find((x) => x.id === id);
      if (j) Object.assign(j, { status, metrics: clone(metrics), error: error ?? null, finishedAt: now() });
    },
    async setJobProject(id, projectId) {
      const j = t.jobs.find((x) => x.id === id);
      if (j) j.projectId = projectId;
    },
    async listJobs({ workspaceId, since, limit }) {
      return clone(
        t.jobs
          .filter((j) => (!workspaceId || j.workspaceId === workspaceId) && (!since || j.createdAt >= since))
          .sort((a, b) => +b.createdAt - +a.createdAt)
          .slice(0, limit),
      );
    },
    async recordAICalls(calls) {
      for (const c of calls) t.aiCalls.push({ ...clone(c), id: randomUUID(), createdAt: now() });
    },
    async aiUsageSince(since) {
      const calls = t.aiCalls.filter((c) => c.createdAt >= since && c.provider !== "mock");
      return { calls: calls.length, costUsd: calls.reduce((s, c) => s + (c.costUsd ?? 0), 0) };
    },
    async listAICalls({ workspaceId, since, limit }) {
      return clone(
        t.aiCalls
          .filter((c) => (!workspaceId || c.workspaceId === workspaceId) && (!since || c.createdAt >= since))
          .sort((a, b) => +b.createdAt - +a.createdAt)
          .slice(0, limit),
      );
    },

    async getPublication(projectId) {
      const p = t.publications.find((x) => x.projectId === projectId);
      return p ? clone(p) : null;
    },
    async getPublicationBySubdomain(subdomain) {
      const p = t.publications.find((x) => x.subdomain === subdomain);
      return p ? clone(p) : null;
    },
    async upsertPublication(input) {
      if (t.publications.some((p) => p.subdomain === input.subdomain && p.projectId !== input.projectId)) throw new Error("SUBDOMAIN_TAKEN");
      const existing = t.publications.find((p) => p.projectId === input.projectId);
      if (existing) {
        Object.assign(existing, input, { updatedAt: now(), error: null, publishedAt: input.status === "live" ? now() : existing.publishedAt });
        return clone(existing);
      }
      const pub: Publication = { ...input, publishedAt: now(), updatedAt: now(), error: null };
      t.publications.push(pub);
      return clone(pub);
    },
    async setPublicationStatus(projectId, status, error = null) {
      const p = t.publications.find((x) => x.projectId === projectId);
      if (p) Object.assign(p, { status, error, updatedAt: now() });
    },

    async addDomain({ projectId, workspaceId, hostname, verificationToken }) {
      if (t.domains.some((d) => d.hostname === hostname)) throw new Error("DOMAIN_TAKEN");
      const d: Domain = { id: randomUUID(), projectId, workspaceId, hostname, verificationToken, status: "pending", lastCheckedAt: null, verifiedAt: null, createdAt: now() };
      t.domains.push(d);
      return clone(d);
    },
    async listDomains(projectId) {
      return clone(t.domains.filter((d) => d.projectId === projectId));
    },
    async getDomain(id) {
      const d = t.domains.find((x) => x.id === id);
      return d ? clone(d) : null;
    },
    async getDomainByHostname(hostname) {
      const d = t.domains.find((x) => x.hostname === hostname);
      return d ? clone(d) : null;
    },
    async updateDomain(id, patch) {
      const d = t.domains.find((x) => x.id === id);
      if (d) Object.assign(d, patch);
    },
    async deleteDomain(id) {
      t.domains = t.domains.filter((d) => d.id !== id);
    },

    async createAsset(input) {
      const a: Asset = { ...input, id: randomUUID(), createdAt: now() };
      t.assets.push(a);
      return clone(a);
    },
    async listAssets(workspaceId) {
      return clone(t.assets.filter((a) => a.workspaceId === workspaceId));
    },
    async workspaceStorageBytes(workspaceId) {
      return t.assets.filter((a) => a.workspaceId === workspaceId).reduce((s, a) => s + a.size, 0);
    },

    async getSubscription(workspaceId) {
      const s = t.subscriptions.find((x) => x.workspaceId === workspaceId);
      return s ? clone(s) : null;
    },
    async upsertSubscription(input) {
      const s = t.subscriptions.find((x) => x.workspaceId === input.workspaceId);
      if (s) Object.assign(s, input, { updatedAt: now() });
      else t.subscriptions.push({ ...input, updatedAt: now() });
    },
    async recordPayment(input) {
      const existing = t.payments.find((p) => p.provider === input.provider && p.providerRef === input.providerRef);
      if (existing) return { payment: clone(existing), created: false };
      const p: Payment = { ...input, id: randomUUID(), createdAt: now() };
      t.payments.push(p);
      return { payment: clone(p), created: true };
    },
    async listPayments(workspaceId) {
      return clone(t.payments.filter((p) => p.workspaceId === workspaceId).sort((a, b) => +b.createdAt - +a.createdAt));
    },
    async addCreditEntry(input) {
      if (t.credits.some((c) => c.workspaceId === input.workspaceId && c.reason === input.reason && c.ref === input.ref)) return { created: false };
      t.credits.push({ ...input, id: randomUUID(), createdAt: now() });
      return { created: true };
    },
    async creditBalance(workspaceId) {
      return t.credits.filter((c) => c.workspaceId === workspaceId).reduce((s, c) => s + c.delta, 0);
    },
    async listCreditEntries(workspaceId, limit) {
      return clone(t.credits.filter((c) => c.workspaceId === workspaceId).sort((a, b) => +b.createdAt - +a.createdAt).slice(0, limit));
    },

    async audit(entry) {
      t.audit.push({ ...clone(entry), id: randomUUID(), createdAt: now() });
    },
    async listAudit({ workspaceId, limit }) {
      return clone(t.audit.filter((a) => !workspaceId || a.workspaceId === workspaceId).sort((a, b) => +b.createdAt - +a.createdAt).slice(0, limit));
    },
    async createSubmission(input) {
      t.submissions.push({ ...input, id: randomUUID(), createdAt: now() });
    },
    async listSubmissions(projectId) {
      return clone(t.submissions.filter((s) => s.projectId === projectId).sort((a, b) => +b.createdAt - +a.createdAt));
    },
    async createReport(input) {
      t.reports.push({ ...input, id: randomUUID(), status: "open", createdAt: now() });
    },
    async listReports(status) {
      return clone(t.reports.filter((r) => !status || r.status === status).sort((a, b) => +b.createdAt - +a.createdAt));
    },
    async closeReport(id) {
      const r = t.reports.find((x) => x.id === id);
      if (r) r.status = "closed";
    },

    // ---------------------------------------------------------------- boutique
    async getStore(projectId) {
      const st = t.stores.find((x) => x.projectId === projectId);
      if (!st) return null;
      const { orderSeq: _seq, ...store } = st;
      return clone(store);
    },
    async upsertStore({ projectId, workspaceId, settings, secrets }) {
      let st = t.stores.find((x) => x.projectId === projectId);
      if (!st) {
        st = { projectId, workspaceId, settings: {}, secrets: {}, orderSeq: 0, updatedAt: now() };
        t.stores.push(st);
      }
      if (settings !== undefined) st.settings = clone(settings);
      if (secrets !== undefined) st.secrets = clone(secrets);
      st.updatedAt = now();
      const { orderSeq: _seq, ...store } = st;
      return clone(store);
    },

    async createProduct(input) {
      if (t.products.some((p) => p.projectId === input.projectId && p.slug === input.slug)) throw new Error("PRODUCT_SLUG_TAKEN");
      const position = Math.max(-1, ...t.products.filter((p) => p.projectId === input.projectId).map((p) => p.position)) + 1;
      const p: Product = { ...clone(input), id: randomUUID(), position, createdAt: now(), updatedAt: now() };
      t.products.push(p);
      return clone(p);
    },
    async updateProduct(id, patch) {
      const p = t.products.find((x) => x.id === id);
      if (!p) return null;
      if (patch.slug && t.products.some((x) => x.id !== id && x.projectId === p.projectId && x.slug === patch.slug)) throw new Error("PRODUCT_SLUG_TAKEN");
      Object.assign(p, clone(patch), { updatedAt: now() });
      return clone(p);
    },
    async getProduct(id) {
      const p = t.products.find((x) => x.id === id);
      return p ? clone(p) : null;
    },
    async getProductBySlug(projectId, slug) {
      const p = t.products.find((x) => x.projectId === projectId && x.slug === slug);
      return p ? clone(p) : null;
    },
    async listProducts(projectId, options = {}) {
      return clone(
        t.products
          .filter((p) => p.projectId === projectId && (!options.activeOnly || p.status === "active"))
          .sort((a, b) => a.position - b.position || +a.createdAt - +b.createdAt),
      );
    },
    async deleteProduct(id) {
      t.products = t.products.filter((p) => p.id !== id);
    },
    async adjustStock(productId, delta) {
      const p = t.products.find((x) => x.id === productId);
      if (p && p.stock !== null) p.stock = Math.max(0, p.stock + delta);
    },

    async createOrder(input, effects) {
      // Vérifications d'abord, modifications ensuite : tout ou rien.
      const totalsByProduct = new Map<string, number>();
      for (const s of effects.stock) totalsByProduct.set(s.productId, (totalsByProduct.get(s.productId) ?? 0) + s.quantity);
      for (const [productId, quantity] of totalsByProduct) {
        const p = t.products.find((x) => x.id === productId && x.projectId === input.projectId);
        if (!p || (p.stock !== null && p.stock < quantity)) throw new Error(`OUT_OF_STOCK:${productId}`);
      }
      const discount = effects.discountId ? t.discounts.find((d) => d.id === effects.discountId) : null;
      if (effects.discountId && (!discount || (discount.maxUses !== null && discount.usedCount >= discount.maxUses))) throw new Error("DISCOUNT_EXHAUSTED");
      for (const [productId, quantity] of totalsByProduct) {
        const p = t.products.find((x) => x.id === productId)!;
        if (p.stock !== null) p.stock -= quantity;
      }
      if (discount) discount.usedCount += 1;
      let st = t.stores.find((x) => x.projectId === input.projectId);
      if (!st) {
        st = { projectId: input.projectId, workspaceId: input.workspaceId, settings: {}, secrets: {}, orderSeq: 0, updatedAt: now() };
        t.stores.push(st);
      }
      st.orderSeq += 1;
      const o: Order = { confirmation: {}, notes: [], assignee: null, courierId: null, ...clone(input), id: randomUUID(), number: st.orderSeq, createdAt: now(), updatedAt: now() };
      t.orders.push(o);
      return clone(o);
    },
    async getOrder(id) {
      const o = t.orders.find((x) => x.id === id);
      return o ? clone(o) : null;
    },
    async listOrders(projectId, q) {
      const needle = q.query?.trim().toLowerCase().replace(/^#/, "") ?? "";
      const all = t.orders
        .filter((o) => o.projectId === projectId)
        .filter((o) => !q.status || o.status === q.status)
        .filter((o) => !q.since || o.createdAt >= q.since)
        .filter((o) => !q.until || o.createdAt < q.until)
        .filter((o) => !q.courierId || o.courierId === q.courierId)
        .filter((o) => !q.ids || q.ids.includes(o.id))
        .filter((o) => !q.queue || o.status === "pending")
        .filter(
          (o) =>
            !needle ||
            String(o.number) === needle ||
            [o.customer.name, o.customer.phone, o.customer.city].some((v) => v.toLowerCase().includes(needle)),
        )
        .sort((a, b) => (q.queue ? queueKey(a).localeCompare(queueKey(b)) || +a.createdAt - +b.createdAt : +b.createdAt - +a.createdAt));
      return { orders: clone(all.slice(q.offset, q.offset + q.limit)), total: all.length };
    },
    async updateOrder(id, patch) {
      const o = t.orders.find((x) => x.id === id);
      if (!o) return null;
      Object.assign(o, clone(patch), { updatedAt: now() });
      return clone(o);
    },

    async createDiscount(input) {
      if (t.discounts.some((d) => d.projectId === input.projectId && d.code === input.code)) throw new Error("DISCOUNT_CODE_TAKEN");
      const d: DiscountCode = { ...clone(input), id: randomUUID(), usedCount: 0, createdAt: now() };
      t.discounts.push(d);
      return clone(d);
    },
    async updateDiscount(id, patch) {
      const d = t.discounts.find((x) => x.id === id);
      if (!d) return null;
      if (patch.code && t.discounts.some((x) => x.id !== id && x.projectId === d.projectId && x.code === patch.code)) throw new Error("DISCOUNT_CODE_TAKEN");
      Object.assign(d, clone(patch));
      return clone(d);
    },
    async listDiscounts(projectId) {
      return clone(t.discounts.filter((d) => d.projectId === projectId).sort((a, b) => +b.createdAt - +a.createdAt));
    },
    async getDiscountByCode(projectId, code) {
      const d = t.discounts.find((x) => x.projectId === projectId && x.code === code.trim().toUpperCase());
      return d ? clone(d) : null;
    },
    async deleteDiscount(id) {
      t.discounts = t.discounts.filter((d) => d.id !== id);
    },

    async recordVisit(projectId, day, visitorHash) {
      const v = t.visits.find((x) => x.projectId === projectId && x.day === day && x.visitorHash === visitorHash);
      if (v) v.views += 1;
      else t.visits.push({ projectId, day, visitorHash, views: 1 });
    },
    async visitStats(projectId, sinceDay) {
      const days = new Map<string, { visitors: number; views: number }>();
      for (const v of t.visits) {
        if (v.projectId !== projectId || v.day < sinceDay) continue;
        const d = days.get(v.day) ?? { visitors: 0, views: 0 };
        d.visitors += 1;
        d.views += v.views;
        days.set(v.day, d);
      }
      return [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([day, d]) => ({ day, ...d }));
    },
    async ordersByPhone(projectId, phoneKey, limit) {
      if (!phoneKey) return [];
      return clone(t.orders.filter((o) => o.projectId === projectId && o.phoneKey === phoneKey).sort((a, b) => +b.createdAt - +a.createdAt).slice(0, limit));
    },

    async createCourier(input) {
      const c: Courier = { ...input, id: randomUUID(), active: true, createdAt: now() };
      t.couriers.push(c);
      return clone(c);
    },
    async listCouriers(projectId) {
      return clone(t.couriers.filter((c) => c.projectId === projectId).sort((a, b) => +a.createdAt - +b.createdAt));
    },
    async updateCourier(id, patch) {
      const c = t.couriers.find((x) => x.id === id);
      if (!c) return null;
      Object.assign(c, patch);
      return clone(c);
    },
    async addRemittance(input) {
      const r: Remittance = { ...input, id: randomUUID(), createdAt: now() };
      t.remittances.push(r);
      return clone(r);
    },
    async listRemittances(projectId, courierId) {
      return clone(t.remittances.filter((r) => r.projectId === projectId && (!courierId || r.courierId === courierId)).sort((a, b) => +b.createdAt - +a.createdAt));
    },

    async savePushSubscription(input) {
      t.push = t.push.filter((p) => p.endpoint !== input.endpoint);
      t.push.push({ ...input, id: randomUUID(), createdAt: now() });
    },
    async deletePushSubscription(endpoint) {
      t.push = t.push.filter((p) => p.endpoint !== endpoint);
    },
    async listPushSubscriptions(userIds) {
      return clone(t.push.filter((p) => userIds.includes(p.userId)));
    },

    async markOnboarding(userId, kind) {
      if (t.onboarding.some((o) => o.userId === userId && o.kind === kind)) return false;
      t.onboarding.push({ userId, kind, sentAt: now() });
      return true;
    },
    async onboardingKinds(userId) {
      return t.onboarding.filter((o) => o.userId === userId).map((o) => o.kind);
    },
    async deleteOnboarding(userId, kind) {
      t.onboarding = t.onboarding.filter((o) => !(o.userId === userId && o.kind === kind));
    },
    async listRecentUsers(since, limit) {
      return clone(t.users.filter((u) => u.createdAt >= since).sort((a, b) => +a.createdAt - +b.createdAt).slice(0, limit));
    },

    async platformSecret(name, create) {
      if (!t.secrets.has(name)) t.secrets.set(name, create());
      return t.secrets.get(name)!;
    },
  };
}

/** Ordre de la file de confirmation : rappels dus d'abord, puis jamais appelées, puis injoignables. */
function queueKey(o: Order): string {
  const c = o.confirmation ?? {};
  if (c.outcome === "callback" && c.callbackAt) return `0${c.callbackAt}`;
  if (!c.attempts) return "1";
  return `2${String(c.attempts).padStart(3, "0")}`;
}
