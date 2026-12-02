-- Batik : schéma initial (PostgreSQL 15+, compatible Supabase).
-- Toutes les données client sont rattachées à un espace de travail (workspace_id) :
-- c'est la frontière d'isolation contrôlée par les services côté serveur.

create extension if not exists pgcrypto;

create table users (
  id uuid primary key,
  email text not null unique check (email = lower(email)),
  name text not null,
  password_hash text not null,
  email_verified_at timestamptz,
  platform_role text not null default 'user' check (platform_role in ('user', 'support', 'admin')),
  disabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table sessions (
  id uuid primary key,
  user_id uuid not null references users (id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  user_agent text not null default '',
  created_at timestamptz not null default now()
);
create index sessions_user_idx on sessions (user_id);

create table auth_tokens (
  id uuid primary key,
  user_id uuid not null references users (id) on delete cascade,
  kind text not null check (kind in ('verify', 'reset')),
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz
);

create table workspaces (
  id uuid primary key,
  name text not null,
  created_at timestamptz not null default now()
);

create table workspace_members (
  workspace_id uuid not null references workspaces (id) on delete cascade,
  user_id uuid not null references users (id) on delete cascade,
  role text not null check (role in ('owner', 'editor', 'viewer')),
  primary key (workspace_id, user_id)
);
create index workspace_members_user_idx on workspace_members (user_id);

create table projects (
  id uuid primary key,
  workspace_id uuid not null references workspaces (id) on delete cascade,
  name text not null,
  sector text not null,
  config jsonb not null,
  created_by uuid not null references users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index projects_workspace_idx on projects (workspace_id) where deleted_at is null;

create table project_versions (
  id uuid primary key,
  project_id uuid not null references projects (id) on delete cascade,
  number integer not null,
  config jsonb not null,
  label text not null,
  source text not null check (source in ('generation', 'manual', 'ai_edit', 'restore', 'publish')),
  created_by uuid not null references users (id),
  created_at timestamptz not null default now(),
  unique (project_id, number)
);

create table generation_jobs (
  id uuid primary key,
  workspace_id uuid not null references workspaces (id) on delete cascade,
  project_id uuid references projects (id) on delete set null,
  user_id uuid not null references users (id),
  kind text not null check (kind in ('express', 'edit')),
  prompt text not null,
  status text not null check (status in ('running', 'succeeded', 'failed')),
  metrics jsonb,
  error text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index generation_jobs_ws_idx on generation_jobs (workspace_id, created_at desc);
create index generation_jobs_created_idx on generation_jobs (created_at desc);

create table ai_calls (
  id uuid primary key,
  job_id uuid references generation_jobs (id) on delete set null,
  workspace_id uuid not null references workspaces (id) on delete cascade,
  task text not null,
  provider text not null,
  model text not null,
  latency_ms integer not null,
  input_tokens integer not null,
  output_tokens integer not null,
  cost_usd numeric(12, 6),
  ok boolean not null,
  fallback_used boolean not null,
  attempts integer not null,
  error text,
  created_at timestamptz not null default now()
);
create index ai_calls_created_idx on ai_calls (created_at desc);

create table publications (
  project_id uuid primary key references projects (id) on delete cascade,
  workspace_id uuid not null references workspaces (id) on delete cascade,
  subdomain text not null unique,
  version_id uuid not null references project_versions (id),
  status text not null check (status in ('live', 'unpublished', 'failed')),
  published_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  error text
);

create table domains (
  id uuid primary key,
  project_id uuid not null references projects (id) on delete cascade,
  workspace_id uuid not null references workspaces (id) on delete cascade,
  hostname text not null unique check (hostname = lower(hostname)),
  verification_token text not null,
  status text not null check (status in ('pending', 'verified', 'failed')),
  last_checked_at timestamptz,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

create table assets (
  id uuid primary key,
  workspace_id uuid not null references workspaces (id) on delete cascade,
  project_id uuid references projects (id) on delete set null,
  mime text not null,
  size integer not null check (size > 0),
  storage_key text not null unique,
  url text not null,
  created_at timestamptz not null default now()
);
create index assets_workspace_idx on assets (workspace_id);

create table subscriptions (
  workspace_id uuid primary key references workspaces (id) on delete cascade,
  plan_id text not null,
  status text not null check (status in ('active', 'past_due', 'canceled')),
  provider text not null,
  provider_ref text,
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);

create table payments (
  id uuid primary key,
  workspace_id uuid not null references workspaces (id) on delete cascade,
  provider text not null,
  provider_ref text not null,
  kind text not null check (kind in ('subscription', 'credits')),
  amount_minor bigint not null,
  currency text not null,
  status text not null check (status in ('paid', 'failed', 'refunded')),
  created_at timestamptz not null default now(),
  unique (provider, provider_ref)
);

create table credit_ledger (
  id uuid primary key,
  workspace_id uuid not null references workspaces (id) on delete cascade,
  delta integer not null,
  reason text not null check (reason in ('monthly_grant', 'generation', 'ai_edit', 'purchase', 'adjustment', 'refund')),
  ref text not null,
  created_at timestamptz not null default now(),
  unique (workspace_id, reason, ref)
);

create table audit_logs (
  id uuid primary key,
  workspace_id uuid references workspaces (id) on delete set null,
  user_id uuid references users (id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text not null,
  meta jsonb not null default '{}',
  ip text not null default '',
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on audit_logs (created_at desc);
create index audit_logs_ws_idx on audit_logs (workspace_id, created_at desc);

create table form_submissions (
  id uuid primary key,
  project_id uuid not null references projects (id) on delete cascade,
  name text not null,
  reply text not null,
  message text not null,
  created_at timestamptz not null default now()
);

create table reports (
  id uuid primary key,
  project_id uuid references projects (id) on delete set null,
  url text not null,
  reason text not null,
  details text not null default '',
  reporter_email text not null default '',
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now()
);

-- La table schema_migrations est créée par scripts/migrate.ts.
