-- Spectraon CRM — core schema (PRD "Data model")
-- Every table carries org_id; RLS (next migration) limits rows to members of that org.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tenancy
-- ---------------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  industry text not null default '',
  plan text not null default 'trial' check (plan in ('trial', 'starter', 'growth')),
  seats int not null default 3 check (seats >= 1),
  language text not null default 'mr' check (language in ('mr', 'hi', 'en', 'hinglish')),
  timezone text not null default 'Asia/Kolkata',
  virtual_number text,
  pipeline_stages text[] not null default array['New', 'Contacted', 'Interested', 'Visit/Demo', 'Won', 'Lost'],
  retention_days int not null default 90 check (retention_days between 7 and 3650),
  digest_hour int not null default 20 check (digest_hour between 0 and 23),
  digest_email text,
  receptionist_enabled boolean not null default false,
  receptionist_minutes_included int not null default 800,
  trial_ends_at timestamptz not null default now() + interval '14 days',
  created_at timestamptz not null default now()
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  name text not null,
  role text not null check (role in ('owner', 'manager', 'rep')),
  phone text not null default '',
  email text,
  device_id text,
  device_model text,
  last_sync_at timestamptz,
  active boolean not null default true,
  is_platform_admin boolean not null default false,
  created_at timestamptz not null default now(),
  unique (org_id, user_id)
);
create index on public.members (user_id);

-- ---------------------------------------------------------------------------
-- CRM
-- ---------------------------------------------------------------------------
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  phone text not null,
  name text not null default 'Unknown',
  source text not null default 'Manual',
  stage text not null default 'New',
  temperature text check (temperature in ('hot', 'warm', 'cold')),
  owner_member_id uuid references public.members (id) on delete set null,
  next_follow_up_at timestamptz,
  need text,
  budget text,
  city text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, phone)
);
create index on public.leads (org_id, owner_member_id);
create index on public.leads (org_id, next_follow_up_at);

create table public.calls (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  lead_id uuid references public.leads (id) on delete set null,
  member_id uuid references public.members (id) on delete set null,
  phone text not null,
  direction text not null check (direction in ('inbound', 'outbound')),
  started_at timestamptz not null,
  duration_s int not null default 0,
  audio_path text,
  status text not null default 'uploaded' check (status in ('uploaded', 'processing', 'done', 'failed', 'no_recording')),
  channel text not null default 'rep_phone' check (channel in ('rep_phone', 'ai_receptionist')),
  outcome text check (outcome in ('interested', 'not_interested', 'call_back', 'no_answer')),
  error text,
  created_at timestamptz not null default now()
);
create index on public.calls (org_id, started_at desc);
create index on public.calls (lead_id);
create index on public.calls (status) where status in ('uploaded', 'failed');
-- Idempotent uploads from the Android app (same call synced twice)
create unique index calls_dedupe on public.calls (org_id, member_id, phone, started_at);

create table public.transcripts (
  id uuid primary key default gen_random_uuid(),
  call_id uuid not null unique references public.calls (id) on delete cascade,
  org_id uuid not null references public.organizations (id) on delete cascade,
  text text not null,
  language text not null,
  asr_model text not null,
  audio_seconds int not null default 0,
  created_at timestamptz not null default now(),
  tsv tsvector generated always as (to_tsvector('simple', text)) stored
);
create index on public.transcripts using gin (tsv);
create index on public.transcripts (org_id);

create table public.call_insights (
  id uuid primary key default gen_random_uuid(),
  call_id uuid not null unique references public.calls (id) on delete cascade,
  org_id uuid not null references public.organizations (id) on delete cascade,
  customer_name text,
  need text,
  budget text,
  next_step text,
  follow_up_date timestamptz,
  temperature text check (temperature in ('hot', 'warm', 'cold')),
  sentiment text check (sentiment in ('positive', 'neutral', 'negative')),
  doubts text[] not null default '{}',
  objections text[] not null default '{}',
  summary text not null default '',
  suggested_message text,
  coaching_tip text,
  llm_tokens int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.call_insights (org_id);

create table public.field_edits (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  call_id uuid not null references public.calls (id) on delete cascade,
  field text not null,
  ai_value text,
  human_value text,
  edited_by uuid references public.members (id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.field_edits (org_id, field);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  lead_id uuid not null references public.leads (id) on delete cascade,
  type text not null check (type in ('call', 'note', 'whatsapp_in', 'whatsapp_out', 'stage_change', 'assignment')),
  ref_id uuid,
  body text,
  member_id uuid references public.members (id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.activities (lead_id, created_at desc);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  lead_id uuid references public.leads (id) on delete cascade,
  assignee_id uuid references public.members (id) on delete set null,
  title text not null,
  type text not null default 'follow_up' check (type in ('follow_up', 'call_back', 'visit', 'other')),
  due_at timestamptz not null,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.tasks (org_id, assignee_id, due_at) where done_at is null;

create table public.knowledge_base (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  kind text not null check (kind in ('product', 'offer', 'faq', 'info')),
  title text not null,
  body text not null default '',
  price_min numeric,
  price_max numeric,
  link text,
  created_at timestamptz not null default now(),
  check (price_min is null or price_max is null or price_min <= price_max)
);

create table public.ignore_numbers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  phone text not null,
  label text,
  scope text not null check (scope in ('personal', 'do_not_answer')),
  member_id uuid references public.members (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index on public.ignore_numbers (org_id, phone);

-- ---------------------------------------------------------------------------
-- Metering & billing
-- ---------------------------------------------------------------------------
create table public.usage_ledger (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  period text not null, -- YYYY-MM
  kind text not null check (kind in ('asr_seconds', 'llm_tokens', 'agent_minutes', 'telephony_minutes')),
  quantity numeric not null,
  cost_inr numeric not null default 0,
  call_id uuid references public.calls (id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.usage_ledger (org_id, period);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null unique references public.organizations (id) on delete cascade,
  razorpay_sub_id text unique,
  plan text not null check (plan in ('trial', 'starter', 'growth')),
  billing text not null default 'annual' check (billing in ('annual', 'monthly')),
  seats int not null default 3,
  status text not null default 'trialing' check (status in ('trialing', 'active', 'past_due', 'cancelled')),
  renews_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  code text not null unique,
  role text not null check (role in ('manager', 'rep')),
  created_by uuid references public.members (id) on delete set null,
  accepted_by uuid references public.members (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  actor_id uuid references public.members (id) on delete set null,
  action text not null check (action in ('export', 'delete', 'merge', 'import', 'data_export')),
  detail text not null,
  created_at timestamptz not null default now()
);
create index on public.audit_log (org_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Private bucket for call audio: path = <org_id>/<call_id>.opus
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('call-audio', 'call-audio', false)
on conflict (id) do nothing;
