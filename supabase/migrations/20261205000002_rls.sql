-- Vistaleads.ai — Row Level Security, RPCs and guard triggers.
-- Rule: a user only sees rows of orgs they are an active member of.
-- Reps additionally only see leads assigned to them (and those leads' calls/tasks/timeline).
-- The AI worker and Razorpay webhook use the service_role key, which bypasses RLS.

-- ---------------------------------------------------------------------------
-- Helper functions (SECURITY DEFINER so policies don't recurse into members' RLS)
-- ---------------------------------------------------------------------------
create or replace function public.my_member_id(p_org uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select id from members where org_id = p_org and user_id = auth.uid() and active limit 1
$$;

create or replace function public.my_role(p_org uuid)
returns text language sql stable security definer set search_path = public as $$
  select role from members where org_id = p_org and user_id = auth.uid() and active limit 1
$$;

create or replace function public.is_member(p_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where org_id = p_org and user_id = auth.uid() and active)
$$;

create or replace function public.is_manager(p_org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role(p_org) in ('owner', 'manager'), false)
$$;

create or replace function public.is_platform_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where user_id = auth.uid() and is_platform_admin and active)
$$;

create or replace function public.can_see_lead(p_lead uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from leads l
    where l.id = p_lead
      and public.is_member(l.org_id)
      and (public.is_manager(l.org_id) or l.owner_member_id = public.my_member_id(l.org_id))
  )
$$;

create or replace function public.can_see_call(p_call uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from calls c
    where c.id = p_call
      and public.is_member(c.org_id)
      and (
        public.is_manager(c.org_id)
        or c.member_id = public.my_member_id(c.org_id)
        or (c.lead_id is not null and public.can_see_lead(c.lead_id))
      )
  )
$$;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere
-- ---------------------------------------------------------------------------
alter table public.organizations enable row level security;
alter table public.members enable row level security;
alter table public.leads enable row level security;
alter table public.calls enable row level security;
alter table public.transcripts enable row level security;
alter table public.call_insights enable row level security;
alter table public.field_edits enable row level security;
alter table public.activities enable row level security;
alter table public.tasks enable row level security;
alter table public.knowledge_base enable row level security;
alter table public.ignore_numbers enable row level security;
alter table public.usage_ledger enable row level security;
alter table public.subscriptions enable row level security;
alter table public.invites enable row level security;
alter table public.audit_log enable row level security;

-- organizations
create policy org_select on public.organizations for select
  using (public.is_member(id) or public.is_platform_admin());
create policy org_update on public.organizations for update
  using (public.my_role(id) = 'owner') with check (public.my_role(id) = 'owner');

-- members
create policy members_select on public.members for select
  using (public.is_member(org_id) or user_id = auth.uid() or public.is_platform_admin());
create policy members_update on public.members for update
  using (public.my_role(org_id) = 'owner' or user_id = auth.uid())
  with check (public.my_role(org_id) = 'owner' or user_id = auth.uid());

-- leads
create policy leads_select on public.leads for select
  using (public.is_member(org_id) and (public.is_manager(org_id) or owner_member_id = public.my_member_id(org_id)));
create policy leads_insert on public.leads for insert
  with check (public.is_member(org_id) and (public.is_manager(org_id) or owner_member_id = public.my_member_id(org_id)));
create policy leads_update on public.leads for update
  using (public.is_member(org_id) and (public.is_manager(org_id) or owner_member_id = public.my_member_id(org_id)))
  with check (public.is_member(org_id) and (public.is_manager(org_id) or owner_member_id = public.my_member_id(org_id)));
create policy leads_delete on public.leads for delete using (public.is_manager(org_id));

-- calls
create policy calls_select on public.calls for select using (public.can_see_call(id));
create policy calls_insert on public.calls for insert
  with check (public.is_member(org_id) and (public.is_manager(org_id) or member_id = public.my_member_id(org_id)));
create policy calls_update on public.calls for update using (public.can_see_call(id)) with check (public.is_member(org_id));

-- transcripts & insights follow call visibility
create policy transcripts_select on public.transcripts for select using (public.can_see_call(call_id));
create policy transcripts_insert on public.transcripts for insert with check (public.is_member(org_id) and public.can_see_call(call_id));
create policy insights_select on public.call_insights for select using (public.can_see_call(call_id));
create policy insights_insert on public.call_insights for insert with check (public.is_member(org_id) and public.can_see_call(call_id));
create policy insights_update on public.call_insights for update using (public.can_see_call(call_id)) with check (public.is_member(org_id));

-- field edits (AI accuracy tracking)
create policy edits_select on public.field_edits for select using (public.is_member(org_id));
create policy edits_insert on public.field_edits for insert with check (public.is_member(org_id) and public.can_see_call(call_id));
create policy edits_update on public.field_edits for update using (public.is_member(org_id) and public.can_see_call(call_id));

-- activities (lead timeline)
create policy activities_select on public.activities for select using (public.can_see_lead(lead_id));
create policy activities_insert on public.activities for insert with check (public.is_member(org_id) and public.can_see_lead(lead_id));

-- tasks
create policy tasks_select on public.tasks for select
  using (public.is_member(org_id) and (public.is_manager(org_id) or assignee_id = public.my_member_id(org_id) or (lead_id is not null and public.can_see_lead(lead_id))));
create policy tasks_insert on public.tasks for insert with check (public.is_member(org_id));
create policy tasks_update on public.tasks for update
  using (public.is_member(org_id) and (public.is_manager(org_id) or assignee_id = public.my_member_id(org_id) or (lead_id is not null and public.can_see_lead(lead_id))));
create policy tasks_delete on public.tasks for delete using (public.is_manager(org_id));

-- knowledge base
create policy kb_select on public.knowledge_base for select using (public.is_member(org_id));
create policy kb_write on public.knowledge_base for all using (public.is_manager(org_id)) with check (public.is_manager(org_id));

-- ignore numbers
create policy ignore_select on public.ignore_numbers for select using (public.is_member(org_id));
create policy ignore_insert on public.ignore_numbers for insert
  with check (public.is_member(org_id) and (scope = 'personal' or public.my_role(org_id) = 'owner'));
create policy ignore_delete on public.ignore_numbers for delete
  using (public.is_manager(org_id) or member_id = public.my_member_id(org_id));

-- usage ledger: members may append (demo pipeline); only owners/admins read
create policy usage_select on public.usage_ledger for select using (public.my_role(org_id) = 'owner' or public.is_platform_admin());
create policy usage_insert on public.usage_ledger for insert with check (public.is_member(org_id));

-- subscriptions: read-only for the org; written by the Razorpay webhook (service role)
create policy subs_select on public.subscriptions for select using (public.is_member(org_id) or public.is_platform_admin());

-- invites
create policy invites_select on public.invites for select using (public.is_manager(org_id));
create policy invites_insert on public.invites for insert with check (public.is_manager(org_id));
create policy invites_delete on public.invites for delete using (public.is_manager(org_id));

-- audit log: append by any member, read by owner
create policy audit_select on public.audit_log for select using (public.my_role(org_id) = 'owner');
create policy audit_insert on public.audit_log for insert with check (public.is_member(org_id));

-- Platform admin read access for the internal admin panel
create policy admin_calls_select on public.calls for select using (public.is_platform_admin());

-- ---------------------------------------------------------------------------
-- Guard triggers
-- ---------------------------------------------------------------------------

-- Owners can edit their org, but plan / seats / trial only change through billing (service role).
create or replace function public.protect_billing_columns()
returns trigger language plpgsql as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and (
       new.plan is distinct from old.plan
    or new.seats is distinct from old.seats
    or new.trial_ends_at is distinct from old.trial_ends_at
    or new.receptionist_minutes_included is distinct from old.receptionist_minutes_included
    or new.virtual_number is distinct from old.virtual_number
  ) then
    raise exception 'Plan, seats and trial can only be changed through billing';
  end if;
  return new;
end $$;
create trigger organizations_protect_billing before update on public.organizations
  for each row execute function public.protect_billing_columns();

-- Members can't promote themselves or flip platform admin; owners can change roles and active.
create or replace function public.protect_member_columns()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') = 'service_role' then return new; end if;
  if new.is_platform_admin is distinct from old.is_platform_admin or new.org_id is distinct from old.org_id or new.user_id is distinct from old.user_id then
    raise exception 'Not allowed';
  end if;
  if (new.role is distinct from old.role or new.active is distinct from old.active) then
    if public.my_role(old.org_id) is distinct from 'owner' then raise exception 'Only the owner can change roles'; end if;
    if old.role = 'owner' then raise exception 'The owner role cannot be changed'; end if;
    if new.role = 'owner' then raise exception 'Use ownership transfer instead'; end if;
  end if;
  if new.active and not old.active then
    if (select count(*) from members where org_id = old.org_id and active) >= (select seats from organizations where id = old.org_id) then
      raise exception 'No free seats';
    end if;
  end if;
  return new;
end $$;
create trigger members_protect before update on public.members
  for each row execute function public.protect_member_columns();

-- A4: block invites above paid seats (active members + pending invites).
create or replace function public.enforce_invite_seats()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  used int;
  paid int;
begin
  select seats into paid from organizations where id = new.org_id;
  select (select count(*) from members where org_id = new.org_id and active)
       + (select count(*) from invites where org_id = new.org_id and accepted_by is null)
    into used;
  if used >= paid then
    raise exception 'All % paid seats are used (including pending invites)', paid;
  end if;
  return new;
end $$;
create trigger invites_seat_limit before insert on public.invites
  for each row execute function public.enforce_invite_seats();

-- Normalise lead phone numbers to +91XXXXXXXXXX so the per-org unique key works.
create or replace function public.normalize_lead_phone()
returns trigger language plpgsql as $$
declare d text := regexp_replace(new.phone, '\D', '', 'g');
begin
  if length(d) = 10 then new.phone := '+91' || d;
  elsif length(d) = 12 and left(d, 2) = '91' then new.phone := '+' || d;
  elsif length(d) = 11 and left(d, 1) = '0' then new.phone := '+91' || right(d, 10);
  end if;
  return new;
end $$;
create trigger leads_normalize_phone before insert or update of phone on public.leads
  for each row execute function public.normalize_lead_phone();

-- ---------------------------------------------------------------------------
-- RPCs used by onboarding
-- ---------------------------------------------------------------------------
create or replace function public.create_organization(
  p_org_name text, p_industry text, p_member_name text, p_phone text, p_email text default null
) returns json language plpgsql security definer set search_path = public as $$
declare
  v_org uuid;
  v_member uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if coalesce(trim(p_org_name), '') = '' then raise exception 'Business name required'; end if;

  insert into organizations (name, industry, digest_email)
  values (trim(p_org_name), coalesce(p_industry, ''), p_email)
  returning id into v_org;

  insert into members (org_id, user_id, name, role, phone, email)
  values (v_org, auth.uid(), trim(p_member_name), 'owner', coalesce(p_phone, ''), p_email)
  returning id into v_member;

  insert into subscriptions (org_id, plan, billing, seats, status, renews_at)
  values (v_org, 'trial', 'annual', 3, 'trialing', now() + interval '14 days');

  return json_build_object('org_id', v_org, 'member_id', v_member);
end $$;

create or replace function public.join_organization(p_code text, p_member_name text, p_phone text)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_inv invites;
  v_seats int;
  v_active int;
  v_member uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;

  select * into v_inv from invites
  where upper(code) = upper(trim(p_code)) and accepted_by is null
  for update;
  if not found then raise exception 'Invalid or already used invite code'; end if;

  if exists (select 1 from members where org_id = v_inv.org_id and user_id = auth.uid()) then
    raise exception 'You are already a member of this team';
  end if;

  select seats into v_seats from organizations where id = v_inv.org_id;
  select count(*) into v_active from members where org_id = v_inv.org_id and active;
  if v_active >= v_seats then
    raise exception 'All % paid seats are in use. Ask the owner to add seats.', v_seats;
  end if;

  insert into members (org_id, user_id, name, role, phone)
  values (v_inv.org_id, auth.uid(), trim(p_member_name), v_inv.role, coalesce(p_phone, ''))
  returning id into v_member;

  update invites set accepted_by = v_member where id = v_inv.id;
  return json_build_object('org_id', v_inv.org_id, 'member_id', v_member);
end $$;

revoke all on function public.create_organization(text, text, text, text, text) from public, anon;
revoke all on function public.join_organization(text, text, text) from public, anon;
grant execute on function public.create_organization(text, text, text, text, text) to authenticated;
grant execute on function public.join_organization(text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: call audio readable only by people who can see the call.
-- Uploads come from the Android app via the API (service role) or signed upload URLs.
-- ---------------------------------------------------------------------------
create policy call_audio_read on storage.objects for select to authenticated
  using (
    bucket_id = 'call-audio'
    and public.is_member(((storage.foldername(name))[1])::uuid)
    and exists (
      select 1 from public.calls c
      where c.audio_path = storage.objects.name and public.can_see_call(c.id)
    )
  );
