-- Boutique : produits, commandes, codes promo, visites, invitations d'équipe.
-- Migration additive : aucune table existante n'est modifiée ni vidée.

create table stores (
  project_id uuid primary key references projects (id) on delete cascade,
  workspace_id uuid not null references workspaces (id) on delete cascade,
  settings jsonb not null default '{}',
  secrets jsonb not null default '{}',
  order_seq integer not null default 0,
  updated_at timestamptz not null default now()
);

create table products (
  id uuid primary key,
  project_id uuid not null references projects (id) on delete cascade,
  workspace_id uuid not null references workspaces (id) on delete cascade,
  name text not null,
  slug text not null,
  description text not null default '',
  price integer not null check (price >= 0),
  compare_at_price integer check (compare_at_price >= 0),
  images jsonb not null default '[]',
  options jsonb not null default '[]',
  offers jsonb not null default '[]',
  stock integer check (stock >= 0),
  status text not null default 'active' check (status in ('active', 'draft')),
  category text not null default '',
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, slug)
);
create index products_project_idx on products (project_id, position);

create table orders (
  id uuid primary key,
  project_id uuid not null references projects (id) on delete cascade,
  workspace_id uuid not null references workspaces (id) on delete cascade,
  number integer not null,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled', 'returned')),
  customer jsonb not null,
  items jsonb not null,
  subtotal integer not null,
  shipping integer not null default 0,
  discount integer not null default 0,
  total integer not null,
  currency text not null,
  discount_code text,
  source text not null check (source in ('site', 'manual')),
  paid boolean not null default false,
  history jsonb not null default '[]',
  event_id text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, number)
);
create index orders_project_created_idx on orders (project_id, created_at desc);

create table discount_codes (
  id uuid primary key,
  project_id uuid not null references projects (id) on delete cascade,
  code text not null,
  type text not null check (type in ('percent', 'fixed')),
  value integer not null check (value > 0),
  min_total integer not null default 0,
  max_uses integer check (max_uses > 0),
  used_count integer not null default 0,
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (project_id, code)
);

-- Visites : un condensat quotidien du visiteur (adresse IP + navigateur + sel),
-- jamais l'adresse IP elle-même.
create table site_visits (
  project_id uuid not null references projects (id) on delete cascade,
  day date not null,
  visitor_hash text not null,
  views integer not null default 1,
  primary key (project_id, day, visitor_hash)
);

create table workspace_invitations (
  id uuid primary key,
  workspace_id uuid not null references workspaces (id) on delete cascade,
  email text not null,
  role text not null check (role in ('editor', 'viewer')),
  token_hash text not null unique,
  invited_by uuid references users (id) on delete set null,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create index workspace_invitations_workspace_idx on workspace_invitations (workspace_id);

-- Défense en profondeur (Supabase) : l'API de données publique de Supabase ne
-- doit lire aucune table. La sécurité au niveau des lignes, sans aucune règle,
-- bloque les rôles « anon » et « authenticated ». Le serveur de l'application se
-- connecte avec le même rôle que cette migration, propriétaire des tables : il
-- n'est pas concerné (seules les tables dont ce rôle est propriétaire sont touchées).
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' and tableowner = current_user loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;
