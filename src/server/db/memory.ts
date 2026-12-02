import { randomUUID } from "node:crypto";
import type { Repository } from "./repo";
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
  Project,
  ProjectVersion,
  Publication,
  Report,
  Session,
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
}

const emptyTables = (): Tables => ({
  users: [], sessions: [], tokens: [], workspaces: [], members: [], projects: [], versions: [], jobs: [], aiCalls: [],
  publications: [], domains: [], assets: [], subscriptions: [], payments: [], credits: [], audit: [], submissions: [], reports: [],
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
  };
}
