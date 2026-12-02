import { randomUUID } from "node:crypto";
import postgres from "postgres";
import type { SiteConfig } from "@/site/schema";
import type { Repository } from "./repo";
import type { AICall, CreditEntry, GenerationJob, Project, ProjectVersion, Publication, User } from "./types";

// Implémentation PostgreSQL (Supabase ou toute base PostgreSQL 15+).
// Les noms de colonnes snake_case sont convertis en camelCase à la lecture.

type Sql = postgres.Sql<Record<string, unknown>>;

export function createPostgresRepository(url: string, options: { max?: number } = {}): Repository & { sql: Sql; end(): Promise<void> } {
  // Pooler Supabase en mode « transaction » (port 6543) : pas de requêtes préparées.
  const transactionPooler = /:6543(\/|$)/.test(url) || process.env.DATABASE_POOL_MODE === "transaction";
  const sql = postgres(url, {
    max: options.max ?? (Number(process.env.DATABASE_POOL_MAX) || (process.env.VERCEL ? 3 : 10)),
    prepare: !transactionPooler,
    idle_timeout: 30,
    connect_timeout: 10,
    transform: { column: { from: postgres.toCamel } },
    // Supabase et la plupart des hébergeurs exigent TLS ; en local (CI), pas de TLS.
    ssl: process.env.DATABASE_SSL === "disable" || /@(localhost|127\.0\.0\.1|postgres)[:/]/.test(url) ? false : "require",
  });
  const json = (v: unknown) => sql.json(v as postgres.JSONValue);
  const one = <T>(rows: readonly T[]): T | null => (rows.length ? rows[0] : null);
  const toNumber = <T extends Record<string, unknown>>(row: T, keys: (keyof T)[]): T => {
    for (const k of keys) if (row[k] !== null && row[k] !== undefined) (row as Record<string, unknown>)[k as string] = Number(row[k]);
    return row;
  };

  return {
    kind: "postgres",
    sql,
    end: () => sql.end({ timeout: 5 }),

    async createUser({ email, name, passwordHash }) {
      try {
        const rows = await sql<User[]>`
          insert into users (id, email, name, password_hash)
          values (${randomUUID()}, ${email.trim().toLowerCase()}, ${name}, ${passwordHash})
          returning *`;
        return rows[0];
      } catch (error) {
        if ((error as { code?: string }).code === "23505") throw new Error("EMAIL_TAKEN");
        throw error;
      }
    },
    async getUserById(id) {
      return one(await sql<User[]>`select * from users where id = ${id}`);
    },
    async getUserByEmail(email) {
      return one(await sql<User[]>`select * from users where email = ${email.trim().toLowerCase()}`);
    },
    async updateUser(id, patch) {
      if (patch.name !== undefined) await sql`update users set name = ${patch.name} where id = ${id}`;
      if (patch.passwordHash !== undefined) await sql`update users set password_hash = ${patch.passwordHash} where id = ${id}`;
      if (patch.emailVerifiedAt !== undefined) await sql`update users set email_verified_at = ${patch.emailVerifiedAt} where id = ${id}`;
      if (patch.platformRole !== undefined) await sql`update users set platform_role = ${patch.platformRole} where id = ${id}`;
      if (patch.disabled !== undefined) await sql`update users set disabled = ${patch.disabled} where id = ${id}`;
    },
    async listUsers({ query, limit, offset }) {
      const pattern = `%${(query ?? "").toLowerCase().replace(/[%_\\]/g, "\\$&")}%`;
      const users = await sql<User[]>`
        select * from users where email like ${pattern} or lower(name) like ${pattern}
        order by created_at desc limit ${limit} offset ${offset}`;
      const [{ count }] = await sql<{ count: string }[]>`
        select count(*) from users where email like ${pattern} or lower(name) like ${pattern}`;
      return { users, total: Number(count) };
    },

    async createSession({ userId, tokenHash, expiresAt, userAgent }) {
      const rows = await sql`
        insert into sessions (id, user_id, token_hash, expires_at, user_agent)
        values (${randomUUID()}, ${userId}, ${tokenHash}, ${expiresAt}, ${userAgent.slice(0, 300)})
        returning *`;
      return rows[0] as never;
    },
    async getSessionByTokenHash(tokenHash) {
      return one(await sql`select * from sessions where token_hash = ${tokenHash}`) as never;
    },
    async deleteSession(id) {
      await sql`delete from sessions where id = ${id}`;
    },
    async deleteUserSessions(userId, exceptSessionId) {
      const result = exceptSessionId
        ? await sql`delete from sessions where user_id = ${userId} and id <> ${exceptSessionId}`
        : await sql`delete from sessions where user_id = ${userId}`;
      return result.count;
    },

    async createAuthToken({ userId, kind, tokenHash, expiresAt }) {
      await sql`
        insert into auth_tokens (id, user_id, kind, token_hash, expires_at)
        values (${randomUUID()}, ${userId}, ${kind}, ${tokenHash}, ${expiresAt})`;
    },
    async consumeAuthToken(tokenHash, kind) {
      return one(
        await sql`
          update auth_tokens set used_at = now()
          where token_hash = ${tokenHash} and kind = ${kind} and used_at is null and expires_at > now()
          returning *`,
      ) as never;
    },

    async createWorkspaceWithOwner(name, ownerId) {
      return sql.begin(async (tx) => {
        const [ws] = await tx`insert into workspaces (id, name) values (${randomUUID()}, ${name}) returning *`;
        await tx`insert into workspace_members (workspace_id, user_id, role) values (${ws.id as string}, ${ownerId}, 'owner')`;
        return ws as never;
      });
    },
    async listWorkspacesForUser(userId) {
      return (await sql`
        select w.*, m.role from workspace_members m join workspaces w on w.id = m.workspace_id
        where m.user_id = ${userId} order by w.created_at`) as never;
    },
    async getMembership(workspaceId, userId) {
      return one(await sql`select * from workspace_members where workspace_id = ${workspaceId} and user_id = ${userId}`) as never;
    },

    async createProject({ workspaceId, name, sector, config, createdBy }) {
      const rows = await sql<Project[]>`
        insert into projects (id, workspace_id, name, sector, config, created_by)
        values (${randomUUID()}, ${workspaceId}, ${name}, ${sector}, ${json(config)}, ${createdBy})
        returning *`;
      return rows[0];
    },
    async getProject(id) {
      return one(await sql<Project[]>`select * from projects where id = ${id} and deleted_at is null`);
    },
    async listProjects(workspaceId) {
      return sql<Project[]>`select * from projects where workspace_id = ${workspaceId} and deleted_at is null order by updated_at desc`;
    },
    async listAllProjects({ limit, offset }) {
      const projects = await sql<Project[]>`select * from projects where deleted_at is null order by created_at desc limit ${limit} offset ${offset}`;
      const [{ count }] = await sql<{ count: string }[]>`select count(*) from projects where deleted_at is null`;
      return { projects, total: Number(count) };
    },
    async updateProjectConfig(id, config: SiteConfig, expectedUpdatedAt) {
      const rows = expectedUpdatedAt
        ? await sql<Project[]>`
            update projects set config = ${json(config)}, sector = ${config.identity.sector},
              updated_at = greatest(clock_timestamp(), updated_at + interval '1 millisecond')
            where id = ${id} and deleted_at is null and date_trunc('milliseconds', updated_at) = ${expectedUpdatedAt}
            returning *`
        : await sql<Project[]>`
            update projects set config = ${json(config)}, sector = ${config.identity.sector},
              updated_at = greatest(clock_timestamp(), updated_at + interval '1 millisecond')
            where id = ${id} and deleted_at is null
            returning *`;
      return one(rows);
    },
    async renameProject(id, name) {
      await sql`update projects set name = ${name} where id = ${id}`;
    },
    async softDeleteProject(id) {
      await sql`update projects set deleted_at = now() where id = ${id}`;
    },

    async createVersion({ projectId, config, label, source, createdBy }) {
      return sql.begin(async (tx) => {
        // Verrou sur le projet : deux versions simultanées ne reçoivent pas le même numéro.
        await tx`select id from projects where id = ${projectId} for update`;
        const [{ next }] = await tx`select coalesce(max(number), 0) + 1 as next from project_versions where project_id = ${projectId}`;
        const [row] = await tx`
          insert into project_versions (id, project_id, number, config, label, source, created_by)
          values (${randomUUID()}, ${projectId}, ${next as number}, ${tx.json(config as postgres.JSONValue)}, ${label}, ${source}, ${createdBy})
          returning *`;
        return row as unknown as ProjectVersion;
      });
    },
    async getVersion(id) {
      return one(await sql<ProjectVersion[]>`select * from project_versions where id = ${id}`);
    },
    async listVersions(projectId) {
      return sql`
        select id, project_id, number, label, source, created_by, created_at
        from project_versions where project_id = ${projectId} order by number desc limit 200` as never;
    },

    async createJob(input) {
      const rows = await sql<GenerationJob[]>`
        insert into generation_jobs (id, workspace_id, project_id, user_id, kind, prompt, status)
        values (${randomUUID()}, ${input.workspaceId}, ${input.projectId}, ${input.userId}, ${input.kind}, ${input.prompt.slice(0, 4000)}, 'running')
        returning *`;
      return rows[0];
    },
    async finishJob(id, status, metrics, error) {
      await sql`
        update generation_jobs set status = ${status}, metrics = ${metrics ? json(metrics) : null},
          error = ${error ?? null}, finished_at = now()
        where id = ${id}`;
    },
    async setJobProject(id, projectId) {
      await sql`update generation_jobs set project_id = ${projectId} where id = ${id}`;
    },
    async listJobs({ workspaceId, since, limit }) {
      return sql<GenerationJob[]>`
        select * from generation_jobs
        where (${workspaceId ?? null}::uuid is null or workspace_id = ${workspaceId ?? null}::uuid)
          and (${since ?? null}::timestamptz is null or created_at >= ${since ?? null}::timestamptz)
        order by created_at desc limit ${limit}`;
    },
    async recordAICalls(calls) {
      for (const c of calls) {
        await sql`
          insert into ai_calls (id, job_id, workspace_id, task, provider, model, latency_ms, input_tokens, output_tokens, cost_usd, ok, fallback_used, attempts, error)
          values (${randomUUID()}, ${c.jobId}, ${c.workspaceId}, ${c.task}, ${c.provider}, ${c.model}, ${c.latencyMs}, ${c.inputTokens},
                  ${c.outputTokens}, ${c.costUsd}, ${c.ok}, ${c.fallbackUsed}, ${c.attempts}, ${c.error ?? null})`;
      }
    },
    async aiUsageSince(since) {
      const [row] = await sql<{ calls: string; cost: string | null }[]>`
        select count(*)::text as calls, coalesce(sum(cost_usd), 0)::text as cost
        from ai_calls where created_at >= ${since} and provider <> 'mock'`;
      return { calls: Number(row?.calls ?? 0), costUsd: Number(row?.cost ?? 0) };
    },
    async listAICalls({ workspaceId, since, limit }) {
      const rows = await sql<AICall[]>`
        select * from ai_calls
        where (${workspaceId ?? null}::uuid is null or workspace_id = ${workspaceId ?? null}::uuid)
          and (${since ?? null}::timestamptz is null or created_at >= ${since ?? null}::timestamptz)
        order by created_at desc limit ${limit}`;
      return rows.map((r) => toNumber(r as unknown as Record<string, unknown>, ["costUsd"]) as unknown as AICall);
    },

    async getPublication(projectId) {
      return one(await sql<Publication[]>`select * from publications where project_id = ${projectId}`);
    },
    async getPublicationBySubdomain(subdomain) {
      return one(await sql<Publication[]>`select * from publications where subdomain = ${subdomain}`);
    },
    async upsertPublication(input) {
      try {
        const rows = await sql<Publication[]>`
          insert into publications (project_id, workspace_id, subdomain, version_id, status)
          values (${input.projectId}, ${input.workspaceId}, ${input.subdomain}, ${input.versionId}, ${input.status})
          on conflict (project_id) do update set
            subdomain = excluded.subdomain, version_id = excluded.version_id, status = excluded.status,
            updated_at = now(), error = null,
            published_at = case when excluded.status = 'live' then now() else publications.published_at end
          returning *`;
        return rows[0];
      } catch (error) {
        if ((error as { code?: string }).code === "23505") throw new Error("SUBDOMAIN_TAKEN");
        throw error;
      }
    },
    async setPublicationStatus(projectId, status, error = null) {
      await sql`update publications set status = ${status}, error = ${error}, updated_at = now() where project_id = ${projectId}`;
    },

    async addDomain({ projectId, workspaceId, hostname, verificationToken }) {
      try {
        const rows = await sql`
          insert into domains (id, project_id, workspace_id, hostname, verification_token, status)
          values (${randomUUID()}, ${projectId}, ${workspaceId}, ${hostname}, ${verificationToken}, 'pending')
          returning *`;
        return rows[0] as never;
      } catch (error) {
        if ((error as { code?: string }).code === "23505") throw new Error("DOMAIN_TAKEN");
        throw error;
      }
    },
    async listDomains(projectId) {
      return sql`select * from domains where project_id = ${projectId} order by created_at` as never;
    },
    async getDomain(id) {
      return one(await sql`select * from domains where id = ${id}`) as never;
    },
    async getDomainByHostname(hostname) {
      return one(await sql`select * from domains where hostname = ${hostname}`) as never;
    },
    async updateDomain(id, patch) {
      if (patch.status !== undefined) await sql`update domains set status = ${patch.status} where id = ${id}`;
      if (patch.lastCheckedAt !== undefined) await sql`update domains set last_checked_at = ${patch.lastCheckedAt} where id = ${id}`;
      if (patch.verifiedAt !== undefined) await sql`update domains set verified_at = ${patch.verifiedAt} where id = ${id}`;
    },
    async deleteDomain(id) {
      await sql`delete from domains where id = ${id}`;
    },

    async createAsset(input) {
      const rows = await sql`
        insert into assets (id, workspace_id, project_id, mime, size, storage_key, url)
        values (${randomUUID()}, ${input.workspaceId}, ${input.projectId}, ${input.mime}, ${input.size}, ${input.storageKey}, ${input.url})
        returning *`;
      return rows[0] as never;
    },
    async listAssets(workspaceId) {
      return sql`select * from assets where workspace_id = ${workspaceId} order by created_at desc` as never;
    },
    async workspaceStorageBytes(workspaceId) {
      const [{ total }] = await sql<{ total: string | null }[]>`select sum(size) as total from assets where workspace_id = ${workspaceId}`;
      return Number(total ?? 0);
    },

    async getSubscription(workspaceId) {
      return one(await sql`select * from subscriptions where workspace_id = ${workspaceId}`) as never;
    },
    async upsertSubscription(input) {
      await sql`
        insert into subscriptions (workspace_id, plan_id, status, provider, provider_ref, current_period_end)
        values (${input.workspaceId}, ${input.planId}, ${input.status}, ${input.provider}, ${input.providerRef}, ${input.currentPeriodEnd})
        on conflict (workspace_id) do update set plan_id = excluded.plan_id, status = excluded.status, provider = excluded.provider,
          provider_ref = excluded.provider_ref, current_period_end = excluded.current_period_end, updated_at = now()`;
    },
    async recordPayment(input) {
      const inserted = await sql`
        insert into payments (id, workspace_id, provider, provider_ref, kind, amount_minor, currency, status)
        values (${randomUUID()}, ${input.workspaceId}, ${input.provider}, ${input.providerRef}, ${input.kind}, ${input.amountMinor}, ${input.currency}, ${input.status})
        on conflict (provider, provider_ref) do nothing
        returning *`;
      if (inserted.length) return { payment: toNumber(inserted[0], ["amountMinor"]) as never, created: true };
      const [existing] = await sql`select * from payments where provider = ${input.provider} and provider_ref = ${input.providerRef}`;
      return { payment: toNumber(existing, ["amountMinor"]) as never, created: false };
    },
    async listPayments(workspaceId) {
      const rows = await sql`select * from payments where workspace_id = ${workspaceId} order by created_at desc`;
      return rows.map((r) => toNumber(r, ["amountMinor"])) as never;
    },
    async addCreditEntry(input) {
      const rows = await sql`
        insert into credit_ledger (id, workspace_id, delta, reason, ref)
        values (${randomUUID()}, ${input.workspaceId}, ${input.delta}, ${input.reason}, ${input.ref})
        on conflict (workspace_id, reason, ref) do nothing
        returning id`;
      return { created: rows.length > 0 };
    },
    async creditBalance(workspaceId) {
      const [{ balance }] = await sql<{ balance: string | null }[]>`select sum(delta) as balance from credit_ledger where workspace_id = ${workspaceId}`;
      return Number(balance ?? 0);
    },
    async listCreditEntries(workspaceId, limit) {
      return sql<CreditEntry[]>`select * from credit_ledger where workspace_id = ${workspaceId} order by created_at desc limit ${limit}`;
    },

    async audit(entry) {
      await sql`
        insert into audit_logs (id, workspace_id, user_id, action, target_type, target_id, meta, ip)
        values (${randomUUID()}, ${entry.workspaceId}, ${entry.userId}, ${entry.action}, ${entry.targetType}, ${entry.targetId}, ${json(entry.meta)}, ${entry.ip})`;
    },
    async listAudit({ workspaceId, limit }) {
      return sql`
        select * from audit_logs
        where (${workspaceId ?? null}::uuid is null or workspace_id = ${workspaceId ?? null}::uuid)
        order by created_at desc limit ${limit}` as never;
    },
    async createSubmission(input) {
      await sql`
        insert into form_submissions (id, project_id, name, reply, message)
        values (${randomUUID()}, ${input.projectId}, ${input.name}, ${input.reply}, ${input.message})`;
    },
    async listSubmissions(projectId) {
      return sql`select * from form_submissions where project_id = ${projectId} order by created_at desc limit 200` as never;
    },
    async createReport(input) {
      await sql`
        insert into reports (id, project_id, url, reason, details, reporter_email)
        values (${randomUUID()}, ${input.projectId}, ${input.url}, ${input.reason}, ${input.details}, ${input.reporterEmail})`;
    },
    async listReports(status) {
      return (status
        ? sql`select * from reports where status = ${status} order by created_at desc limit 200`
        : sql`select * from reports order by created_at desc limit 200`) as never;
    },
    async closeReport(id) {
      await sql`update reports set status = 'closed' where id = ${id}`;
    },
  };
}

export type { User };
