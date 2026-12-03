import { randomUUID } from "node:crypto";
import postgres from "postgres";
import type { SiteConfig } from "@/site/schema";
import type { Repository } from "./repo";
import type { AICall, Courier, CreditEntry, DiscountCode, GenerationJob, Invitation, Order, Product, Project, ProjectVersion, Publication, PushSubscriptionRecord, Remittance, Store, User } from "./types";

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
      if (patch.email !== undefined) await sql`update users set email = ${patch.email.trim().toLowerCase()} where id = ${id}`;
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
    async listMembers(workspaceId) {
      return (await sql`
        select m.user_id, u.name, u.email, m.role from workspace_members m join users u on u.id = m.user_id
        where m.workspace_id = ${workspaceId} order by (m.role = 'owner') desc, u.name`) as never;
    },
    async setMember(workspaceId, userId, role) {
      await sql`
        insert into workspace_members (workspace_id, user_id, role) values (${workspaceId}, ${userId}, ${role})
        on conflict (workspace_id, user_id) do update set role = excluded.role`;
    },
    async removeMember(workspaceId, userId) {
      await sql`delete from workspace_members where workspace_id = ${workspaceId} and user_id = ${userId}`;
    },
    async renameWorkspace(workspaceId, name) {
      await sql`update workspaces set name = ${name} where id = ${workspaceId}`;
    },
    async createInvitation(input) {
      const rows = await sql<Invitation[]>`
        insert into workspace_invitations (id, workspace_id, email, role, token_hash, invited_by, expires_at)
        values (${randomUUID()}, ${input.workspaceId}, ${input.email}, ${input.role}, ${input.tokenHash}, ${input.invitedBy}, ${input.expiresAt})
        returning *`;
      return rows[0];
    },
    async listInvitations(workspaceId) {
      return sql<Invitation[]>`
        select * from workspace_invitations
        where workspace_id = ${workspaceId} and accepted_at is null and expires_at > now() order by created_at desc`;
    },
    async getInvitationByTokenHash(tokenHash) {
      return one(await sql<Invitation[]>`select * from workspace_invitations where token_hash = ${tokenHash}`);
    },
    async acceptInvitation(id) {
      return one(await sql<Invitation[]>`
        update workspace_invitations set accepted_at = now()
        where id = ${id} and accepted_at is null and expires_at > now() returning *`);
    },
    async deleteInvitation(id) {
      await sql`delete from workspace_invitations where id = ${id}`;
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

    // ---------------------------------------------------------------- boutique
    async getStore(projectId) {
      return one(await sql<Store[]>`select project_id, workspace_id, settings, secrets, updated_at from stores where project_id = ${projectId}`);
    },
    async upsertStore({ projectId, workspaceId, settings, secrets }) {
      const rows = await sql<Store[]>`
        insert into stores (project_id, workspace_id, settings, secrets)
        values (${projectId}, ${workspaceId}, ${json(settings ?? {})}, ${json(secrets ?? {})})
        on conflict (project_id) do update set
          settings = ${settings === undefined ? sql`stores.settings` : json(settings)},
          secrets = ${secrets === undefined ? sql`stores.secrets` : json(secrets)},
          updated_at = now()
        returning project_id, workspace_id, settings, secrets, updated_at`;
      return rows[0];
    },

    async createProduct(input) {
      try {
        const rows = await sql<Product[]>`
          insert into products (id, project_id, workspace_id, name, slug, description, price, compare_at_price, images, options, offers, stock, status, category, position)
          values (${randomUUID()}, ${input.projectId}, ${input.workspaceId}, ${input.name}, ${input.slug}, ${input.description}, ${input.price},
            ${input.compareAtPrice}, ${json(input.images)}, ${json(input.options)}, ${json(input.offers)}, ${input.stock}, ${input.status}, ${input.category},
            (select coalesce(max(position) + 1, 0) from products where project_id = ${input.projectId}))
          returning *`;
        return rows[0];
      } catch (error) {
        if ((error as { code?: string }).code === "23505") throw new Error("PRODUCT_SLUG_TAKEN");
        throw error;
      }
    },
    async updateProduct(id, patch) {
      const columns: Record<string, string> = {
        name: "name", slug: "slug", description: "description", price: "price", compareAtPrice: "compare_at_price", images: "images",
        options: "options", offers: "offers", stock: "stock", status: "status", category: "category", position: "position",
      };
      const set: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(patch)) {
        if (value === undefined || !columns[key]) continue;
        set[columns[key]] = ["images", "options", "offers"].includes(key) ? json(value) : value;
      }
      if (!Object.keys(set).length) return one(await sql<Product[]>`select * from products where id = ${id}`);
      try {
        return one(await sql<Product[]>`update products set ${sql(set as Record<string, postgres.SerializableParameter>)}, updated_at = now() where id = ${id} returning *`);
      } catch (error) {
        if ((error as { code?: string }).code === "23505") throw new Error("PRODUCT_SLUG_TAKEN");
        throw error;
      }
    },
    async getProduct(id) {
      return one(await sql<Product[]>`select * from products where id = ${id}`);
    },
    async getProductBySlug(projectId, slug) {
      return one(await sql<Product[]>`select * from products where project_id = ${projectId} and slug = ${slug}`);
    },
    async listProducts(projectId, options = {}) {
      return sql<Product[]>`
        select * from products where project_id = ${projectId} ${options.activeOnly ? sql`and status = 'active'` : sql``}
        order by position, created_at limit 1000`;
    },
    async deleteProduct(id) {
      await sql`delete from products where id = ${id}`;
    },
    async adjustStock(productId, delta) {
      await sql`update products set stock = greatest(0, stock + ${delta}), updated_at = now() where id = ${productId} and stock is not null`;
    },

    async createOrder(input, effects) {
      const quantities = new Map<string, number>();
      for (const s of effects.stock) quantities.set(s.productId, (quantities.get(s.productId) ?? 0) + s.quantity);
      return (await sql.begin(async (tx) => {
        for (const [productId, quantity] of quantities) {
          const rows = await tx`
            update products set stock = stock - ${quantity}, updated_at = now()
            where id = ${productId} and project_id = ${input.projectId} and (stock is null or stock >= ${quantity}) returning id`;
          if (!rows.length) throw new Error(`OUT_OF_STOCK:${productId}`);
        }
        if (effects.discountId) {
          const rows = await tx`
            update discount_codes set used_count = used_count + 1
            where id = ${effects.discountId} and (max_uses is null or used_count < max_uses) returning id`;
          if (!rows.length) throw new Error("DISCOUNT_EXHAUSTED");
        }
        const [seq] = await tx<{ orderSeq: number }[]>`
          insert into stores (project_id, workspace_id, order_seq) values (${input.projectId}, ${input.workspaceId}, 1)
          on conflict (project_id) do update set order_seq = stores.order_seq + 1 returning order_seq`;
        const [order] = await tx<Order[]>`
          insert into orders (id, project_id, workspace_id, number, status, customer, items, subtotal, shipping, discount, total, currency,
            discount_code, source, paid, history, event_id, phone_key, confirmation, notes, flags, assignee, courier_id)
          values (${randomUUID()}, ${input.projectId}, ${input.workspaceId}, ${seq.orderSeq}, ${input.status}, ${json(input.customer)}, ${json(input.items)},
            ${input.subtotal}, ${input.shipping}, ${input.discount}, ${input.total}, ${input.currency}, ${input.discountCode}, ${input.source},
            ${input.paid}, ${json(input.history)}, ${input.eventId}, ${input.phoneKey}, ${json(input.confirmation ?? {})}, ${json(input.notes ?? [])},
            ${json(input.flags)}, ${input.assignee ?? null}, ${input.courierId ?? null})
          returning *`;
        return order;
      })) as unknown as Order;
    },
    async getOrder(id) {
      return one(await sql<Order[]>`select * from orders where id = ${id}`);
    },
    async listOrders(projectId, q) {
      const needle = (q.query ?? "").trim().replace(/^#/, "");
      const like = `%${needle.replace(/[\\%_]/g, "\\$&")}%`;
      const rows = await sql<(Order & { fullCount: string })[]>`
        select *, count(*) over () as full_count from orders
        where project_id = ${projectId}
          ${q.status ? sql`and status = ${q.status}` : sql``}
          ${q.since ? sql`and created_at >= ${q.since}` : sql``}
          ${q.until ? sql`and created_at < ${q.until}` : sql``}
          ${needle ? sql`and (number::text = ${needle} or customer->>'name' ilike ${like} or customer->>'phone' ilike ${like} or customer->>'city' ilike ${like})` : sql``}
          ${q.courierId ? sql`and courier_id = ${q.courierId}` : sql``}
          ${q.ids ? sql`and id = any(${q.ids}::uuid[])` : sql``}
          ${q.queue ? sql`and status = 'pending'` : sql``}
        order by ${
          q.queue
            ? sql`case when confirmation->>'outcome' = 'callback' and confirmation->>'callbackAt' is not null then '0' || (confirmation->>'callbackAt')
                       when coalesce((confirmation->>'attempts')::int, 0) = 0 then '1'
                       else '2' || lpad(confirmation->>'attempts', 3, '0') end, created_at`
            : sql`created_at desc`
        } limit ${q.limit} offset ${q.offset}`;
      const total = rows.length ? Number(rows[0].fullCount) : 0;
      return { orders: rows.map(({ fullCount: _c, ...o }) => o as Order), total };
    },
    async updateOrder(id, patch) {
      const set: Record<string, unknown> = {};
      if (patch.status !== undefined) set.status = patch.status;
      if (patch.paid !== undefined) set.paid = patch.paid;
      if (patch.customer !== undefined) set.customer = json(patch.customer);
      if (patch.history !== undefined) set.history = json(patch.history);
      if (patch.confirmation !== undefined) set.confirmation = json(patch.confirmation);
      if (patch.notes !== undefined) set.notes = json(patch.notes);
      if (patch.flags !== undefined) set.flags = json(patch.flags);
      if (patch.assignee !== undefined) set.assignee = patch.assignee;
      if (patch.courierId !== undefined) set.courier_id = patch.courierId;
      if (!Object.keys(set).length) return one(await sql<Order[]>`select * from orders where id = ${id}`);
      return one(await sql<Order[]>`update orders set ${sql(set as Record<string, postgres.SerializableParameter>)}, updated_at = now() where id = ${id} returning *`);
    },

    async createDiscount(input) {
      try {
        const rows = await sql<DiscountCode[]>`
          insert into discount_codes (id, project_id, code, type, value, min_total, max_uses, starts_at, ends_at, active)
          values (${randomUUID()}, ${input.projectId}, ${input.code}, ${input.type}, ${input.value}, ${input.minTotal}, ${input.maxUses},
            ${input.startsAt}, ${input.endsAt}, ${input.active})
          returning *`;
        return rows[0];
      } catch (error) {
        if ((error as { code?: string }).code === "23505") throw new Error("DISCOUNT_CODE_TAKEN");
        throw error;
      }
    },
    async updateDiscount(id, patch) {
      const columns: Record<string, string> = {
        code: "code", type: "type", value: "value", minTotal: "min_total", maxUses: "max_uses", startsAt: "starts_at", endsAt: "ends_at", active: "active",
      };
      const set: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(patch)) if (value !== undefined && columns[key]) set[columns[key]] = value;
      if (!Object.keys(set).length) return one(await sql<DiscountCode[]>`select * from discount_codes where id = ${id}`);
      try {
        return one(await sql<DiscountCode[]>`update discount_codes set ${sql(set as Record<string, postgres.SerializableParameter>)} where id = ${id} returning *`);
      } catch (error) {
        if ((error as { code?: string }).code === "23505") throw new Error("DISCOUNT_CODE_TAKEN");
        throw error;
      }
    },
    async listDiscounts(projectId) {
      return sql<DiscountCode[]>`select * from discount_codes where project_id = ${projectId} order by created_at desc`;
    },
    async getDiscountByCode(projectId, code) {
      return one(await sql<DiscountCode[]>`select * from discount_codes where project_id = ${projectId} and code = ${code.trim().toUpperCase()}`);
    },
    async deleteDiscount(id) {
      await sql`delete from discount_codes where id = ${id}`;
    },

    async recordVisit(projectId, day, visitorHash) {
      await sql`
        insert into site_visits (project_id, day, visitor_hash) values (${projectId}, ${day}::date, ${visitorHash})
        on conflict (project_id, day, visitor_hash) do update set views = site_visits.views + 1`;
    },
    async visitStats(projectId, sinceDay) {
      return sql<{ day: string; visitors: number; views: number }[]>`
        select to_char(day, 'YYYY-MM-DD') as day, count(*)::int as visitors, sum(views)::int as views
        from site_visits where project_id = ${projectId} and day >= ${sinceDay}::date
        group by day order by day`;
    },
    async ordersByPhone(projectId, phoneKey, limit) {
      if (!phoneKey) return [];
      return sql<Order[]>`select * from orders where project_id = ${projectId} and phone_key = ${phoneKey} order by created_at desc limit ${limit}`;
    },

    async createCourier(input) {
      const rows = await sql<Courier[]>`
        insert into couriers (id, project_id, name, phone) values (${randomUUID()}, ${input.projectId}, ${input.name}, ${input.phone}) returning *`;
      return rows[0];
    },
    async listCouriers(projectId) {
      return sql<Courier[]>`select * from couriers where project_id = ${projectId} order by created_at`;
    },
    async updateCourier(id, patch) {
      const set: Record<string, unknown> = {};
      if (patch.name !== undefined) set.name = patch.name;
      if (patch.phone !== undefined) set.phone = patch.phone;
      if (patch.active !== undefined) set.active = patch.active;
      if (!Object.keys(set).length) return one(await sql<Courier[]>`select * from couriers where id = ${id}`);
      return one(await sql<Courier[]>`update couriers set ${sql(set as Record<string, postgres.SerializableParameter>)} where id = ${id} returning *`);
    },
    async addRemittance(input) {
      const rows = await sql<Remittance[]>`
        insert into courier_remittances (id, project_id, courier_id, amount, note, created_by)
        values (${randomUUID()}, ${input.projectId}, ${input.courierId}, ${input.amount}, ${input.note}, ${input.createdBy}) returning *`;
      return rows[0];
    },
    async listRemittances(projectId, courierId) {
      return sql<Remittance[]>`
        select * from courier_remittances where project_id = ${projectId} ${courierId ? sql`and courier_id = ${courierId}` : sql``}
        order by created_at desc limit 2000`;
    },

    async savePushSubscription(input) {
      await sql`
        insert into push_subscriptions (id, user_id, endpoint, p256dh, auth, user_agent)
        values (${randomUUID()}, ${input.userId}, ${input.endpoint}, ${input.p256dh}, ${input.auth}, ${input.userAgent})
        on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, user_agent = excluded.user_agent`;
    },
    async deletePushSubscription(endpoint) {
      await sql`delete from push_subscriptions where endpoint = ${endpoint}`;
    },
    async listPushSubscriptions(userIds) {
      if (!userIds.length) return [];
      return sql<PushSubscriptionRecord[]>`select * from push_subscriptions where user_id = any(${userIds}::uuid[])`;
    },

    async markOnboarding(userId, kind) {
      const rows = await sql`insert into onboarding_messages (user_id, kind) values (${userId}, ${kind}) on conflict do nothing returning kind`;
      return rows.length > 0;
    },
    async onboardingKinds(userId) {
      return (await sql<{ kind: string }[]>`select kind from onboarding_messages where user_id = ${userId}`).map((r) => r.kind);
    },
    async deleteOnboarding(userId, kind) {
      await sql`delete from onboarding_messages where user_id = ${userId} and kind = ${kind}`;
    },
    async listRecentUsers(since, limit) {
      return sql<User[]>`select * from users where created_at >= ${since} and not disabled order by created_at limit ${limit}`;
    },

    async platformSecret(name, create) {
      await sql`insert into platform_secrets (name, value) values (${name}, ${create()}) on conflict (name) do nothing`;
      return (await sql<{ value: string }[]>`select value from platform_secrets where name = ${name}`)[0].value;
    },
  };
}

export type { User };
