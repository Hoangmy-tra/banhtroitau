create table if not exists public.store_settings (
  id text primary key check (id = 'shop'),
  data jsonb not null
);

create table if not exists public.products (
  id text primary key,
  data jsonb not null,
  available boolean not null default true,
  sort_order integer not null default 0
);

create table if not exists public.orders (
  id text primary key,
  data jsonb not null,
  phone_normalized text not null,
  status text not null,
  created_at timestamptz not null
);

create index if not exists orders_phone_normalized_idx on public.orders (phone_normalized);
create index if not exists orders_created_at_idx on public.orders (created_at desc);

alter table public.store_settings enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;

grant all on public.store_settings to service_role;
grant all on public.products to service_role;
grant all on public.orders to service_role;
