-- WattWorth accounts: users, per-user settings, and two starter accounts.
-- Run once in the Supabase SQL Editor of the hosted project. It does not touch the existing demo data.
-- Safe to run again: every statement is guarded.

create table if not exists public.app_users (
  id uuid primary key default gen_random_uuid(),
  username text not null unique check (username ~ '^[a-z0-9_.-]{3,30}$'),
  display_name text,
  password_hash text not null,
  role text not null default 'member' check (role in ('admin', 'member')),
  household_id text not null references public.households (id),
  created_at timestamptz not null default now(),
  last_login_at timestamptz,
  login_count integer not null default 0
);

create table if not exists public.user_state (
  user_id uuid primary key references public.app_users (id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists app_users_household_idx on public.app_users (household_id);

-- Only the server (service-role key) may read or write these tables. The public anon key gets nothing.
alter table public.app_users enable row level security;
alter table public.user_state enable row level security;
revoke all on public.app_users, public.user_state from anon, authenticated;

-- The server also creates households, tariffs and appliances for new accounts, with the service role.
-- Existing anon read policies on those tables stay exactly as they are.

-- Starter accounts. Both use the shared demo household. Passwords are in the private accounts note.
insert into public.app_users (username, display_name, password_hash, role, household_id)
values
  ('admin', 'Administrator', 'scrypt$rzTZ3oVxDcvc4uJ4hM8yHA$POBBH-XWpPmO364cDt88Nyf9JF5MUg5skgidQYLv074ONbWWeE_6fSmgZ6gdy0UOX1_xZzkt0PxDoFxN5pSx_g', 'admin', 'demo'),
  ('demo', 'Demo house', 'scrypt$CMR0V3KPm9d0S7btjWabYA$R3LDEFUjr7p1fJoT8fMoawJ1oydM3twAI2MtFjQCe_rjsFpZvGM-qx4lPWMo79KXHX3vpIgs9P0B8O74YJlRLA', 'member', 'demo')
on conflict (username) do nothing;
