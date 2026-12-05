-- Vistaleads.ai — enterprise & payments
-- * teams (branches / regions) for larger businesses
-- * GST billing details for B2B invoices (input tax credit)
-- * payments ledger written by the billing API (Razorpay)
-- * enterprise plan

-- Plans: allow enterprise
alter table public.organizations drop constraint if exists organizations_plan_check;
alter table public.organizations add constraint organizations_plan_check check (plan in ('trial', 'starter', 'growth', 'enterprise'));
alter table public.subscriptions drop constraint if exists subscriptions_plan_check;
alter table public.subscriptions add constraint subscriptions_plan_check check (plan in ('trial', 'starter', 'growth', 'enterprise'));

-- GST / billing identity
alter table public.organizations
  add column if not exists gstin text check (gstin is null or gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  add column if not exists billing_name text,
  add column if not exists billing_address text,
  add column if not exists billing_state text;

-- ---------------------------------------------------------------------------
-- Teams / branches
-- ---------------------------------------------------------------------------
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  city text,
  manager_member_id uuid references public.members (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (org_id, name)
);
alter table public.members add column if not exists team_id uuid references public.teams (id) on delete set null;
create index if not exists members_team_idx on public.members (team_id);

alter table public.teams enable row level security;
create policy teams_select on public.teams for select using (public.is_member(org_id));
create policy teams_write on public.teams for all using (public.is_manager(org_id)) with check (public.is_manager(org_id));

-- ---------------------------------------------------------------------------
-- Payments (Razorpay). Inserted by the billing API with the service role.
-- ---------------------------------------------------------------------------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  razorpay_order_id text not null,
  razorpay_payment_id text not null unique,
  amount_paise bigint not null check (amount_paise > 0),
  currency text not null default 'INR',
  plan text not null,
  billing text not null check (billing in ('annual', 'monthly')),
  seats int not null,
  status text not null,
  method text,
  invoice_number text,
  created_at timestamptz not null default now()
);
create index if not exists payments_org_idx on public.payments (org_id, created_at desc);
alter table public.payments enable row level security;
create policy payments_select on public.payments for select using (public.my_role(org_id) = 'owner' or public.is_platform_admin());
-- no insert/update policy: only the service role (billing API) writes payments

-- Billing columns are part of what owners may edit (GST details), but plan/seats stay protected.
-- (protect_billing_columns trigger from migration 2 already blocks plan / seats / trial.)
