-- Confirmation des commandes, anti-fraude, livreurs et encaissements,
-- notifications push, messages d'accueil. Migration additive : colonnes
-- ajoutées avec valeur par défaut, nouvelles tables ; rien n'est supprimé.

alter table orders add column phone_key text not null default '';
update orders set phone_key = right(regexp_replace(coalesce(customer->>'phone', ''), '\D', '', 'g'), 8);
create index orders_phone_idx on orders (project_id, phone_key);
alter table orders add column confirmation jsonb not null default '{}';
alter table orders add column notes jsonb not null default '[]';
alter table orders add column flags jsonb not null default '[]';
alter table orders add column assignee uuid references users (id) on delete set null;

create table couriers (
  id uuid primary key,
  project_id uuid not null references projects (id) on delete cascade,
  name text not null,
  phone text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index couriers_project_idx on couriers (project_id);
alter table orders add column courier_id uuid references couriers (id) on delete set null;

create table courier_remittances (
  id uuid primary key,
  project_id uuid not null references projects (id) on delete cascade,
  courier_id uuid not null references couriers (id) on delete cascade,
  amount integer not null check (amount > 0),
  note text not null default '',
  created_by uuid references users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index courier_remittances_idx on courier_remittances (project_id, courier_id);

create table push_subscriptions (
  id uuid primary key,
  user_id uuid not null references users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text not null default '',
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on push_subscriptions (user_id);

create table onboarding_messages (
  user_id uuid not null references users (id) on delete cascade,
  kind text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, kind)
);

-- Secrets générés par la plateforme elle-même (clés VAPID des notifications).
create table platform_secrets (
  name text primary key,
  value text not null,
  created_at timestamptz not null default now()
);

do $$
declare t record;
begin
  for t in select tablename from pg_tables
    where schemaname = 'public' and tableowner = current_user
      and tablename in ('couriers', 'courier_remittances', 'push_subscriptions', 'onboarding_messages', 'platform_secrets') loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;
