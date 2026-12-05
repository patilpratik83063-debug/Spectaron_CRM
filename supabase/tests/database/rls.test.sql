-- Run with: supabase test db
-- PRD security requirement: "automated tests that a user of org A cannot read org B",
-- plus: reps only see their own leads; seat limit blocks invites.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

-- Users
insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'owner-a@test.local', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'owner-b@test.local', 'authenticated', 'authenticated'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'rep-a@test.local', 'authenticated', 'authenticated');

create or replace function pg_temp.login(uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

-- Owner A creates org A with two leads
select pg_temp.login('aaaaaaaa-0000-0000-0000-000000000001');
select create_organization('Org A', 'Travel', 'Owner A', '+919800000001') ->> 'org_id' as org_a \gset
insert into leads (org_id, phone, name) values (:'org_a', '9800000011', 'Lead A1'), (:'org_a', '9800000012', 'Lead A2');
insert into invites (org_id, code, role) values (:'org_a', 'REPA01', 'rep');

-- Owner B creates org B with one lead
select pg_temp.login('bbbbbbbb-0000-0000-0000-000000000001');
select create_organization('Org B', 'Realty', 'Owner B', '+919800000002') ->> 'org_id' as org_b \gset
insert into leads (org_id, phone, name) values (:'org_b', '9800000021', 'Lead B1');

select is((select count(*)::int from leads), 1, 'Owner B sees only org B leads');
select is((select count(*)::int from organizations), 1, 'Owner B sees only org B');
select is((select count(*)::int from leads where org_id = :'org_a'), 0, 'Owner B cannot read org A leads by id');
select throws_ok(
  format($$ insert into leads (org_id, phone, name) values (%L, '9800000099', 'Injected') $$, :'org_a'),
  '42501', null, 'Owner B cannot insert into org A'
);

-- Owner A sees both leads, normalised phone
select pg_temp.login('aaaaaaaa-0000-0000-0000-000000000001');
select is((select count(*)::int from leads), 2, 'Owner A sees org A leads');
select is((select phone from leads where name = 'Lead A1'), '+919800000011', 'Phone normalised to +91');

-- Rep joins org A and gets one lead assigned
select pg_temp.login('aaaaaaaa-0000-0000-0000-000000000002');
select join_organization('REPA01', 'Rep A', '+919800000003') ->> 'member_id' as rep_a \gset
select pg_temp.login('aaaaaaaa-0000-0000-0000-000000000001');
update leads set owner_member_id = :'rep_a' where name = 'Lead A1';

select pg_temp.login('aaaaaaaa-0000-0000-0000-000000000002');
select is((select count(*)::int from leads), 1, 'Rep sees only leads assigned to them');

-- Seat limit (3 seats: owner + rep = 2 active) → one more invite OK, second blocked
select pg_temp.login('aaaaaaaa-0000-0000-0000-000000000001');
select lives_ok($$ insert into invites (org_id, code, role) select id, 'REPA02', 'rep' from organizations $$, 'Invite within seats is allowed');
select throws_like($$ insert into invites (org_id, code, role) select id, 'REPA03', 'rep' from organizations $$, '%paid seats%', 'Invite above paid seats is blocked');

select * from finish();
rollback;
