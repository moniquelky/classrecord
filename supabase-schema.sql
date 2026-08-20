-- 兒子運動費用 tracker — Supabase schema
-- Run this once in your Supabase project's SQL editor.

create extension if not exists "uuid-ossp";

-- 運動 (Sport)
create table if not exists sports (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  icon text not null default 'circle',      -- key into ICONS map in app.js
  color text not null default '#C9D94A',    -- accent hex used for this sport
  sort_order int not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

-- 教練/機構 (Provider)
create table if not exists providers (
  id uuid primary key default uuid_generate_v4(),
  sport_id uuid not null references sports(id) on delete cascade,
  name text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 收費方案 (Plan) — lives under a provider. One provider can have several
-- (e.g. Kelvin 1對1 = per_session, Kelvin 1對2 = package of 10)
create table if not exists plans (
  id uuid primary key default uuid_generate_v4(),
  provider_id uuid not null references providers(id) on delete cascade,
  label text not null,                      -- e.g. "1對2 (10堂)"
  mode text not null check (mode in ('package','subscription','per_session')),

  -- package fields
  total_sessions int,
  package_price numeric,

  -- subscription fields
  monthly_price numeric,
  period text,                              -- 'monthly' | 'semester'

  -- per_session fields: [{ "hours":1, "group_size":1, "price":600 }, ...]
  price_matrix jsonb,

  default_hours numeric not null default 1,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 上堂記錄 (Session log) — the core table every report is built from
create table if not exists sessions (
  id uuid primary key default uuid_generate_v4(),
  plan_id uuid not null references plans(id) on delete cascade,
  sport_id uuid not null references sports(id) on delete cascade,  -- denormalised for fast queries
  session_date date not null default current_date,
  hours numeric not null default 1,
  group_size int,
  amount numeric not null default 0,
  status text not null default 'completed' check (status in ('completed','cancelled','refunded')),
  notes text,
  created_at timestamptz not null default now()
);

-- 續費紀錄 (Subscription payments) — for monthly / semester plans
create table if not exists payments (
  id uuid primary key default uuid_generate_v4(),
  plan_id uuid not null references plans(id) on delete cascade,
  paid_date date not null default current_date,
  amount numeric not null default 0,
  covers_until date,                        -- when this payment's coverage ends -> drives renewal reminder
  created_at timestamptz not null default now()
);

alter table sports enable row level security;
alter table providers enable row level security;
alter table plans enable row level security;
alter table sessions enable row level security;
alter table payments enable row level security;

-- Single-family app: allow full access to anyone holding the anon key.
-- Tighten this later with real auth if you ever share the project.
create policy "allow all sports" on sports for all using (true) with check (true);
create policy "allow all providers" on providers for all using (true) with check (true);
create policy "allow all plans" on plans for all using (true) with check (true);
create policy "allow all sessions" on sessions for all using (true) with check (true);
create policy "allow all payments" on payments for all using (true) with check (true);
