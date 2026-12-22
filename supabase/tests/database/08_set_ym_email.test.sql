-- IT records a newly created YM email. Run with: supabase test db
-- Relies on supabase/seed.sql (fictional data).
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

create function pg_temp.sign_in(n int) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object(
    'sub', format('93000000-0000-0000-0000-%s', lpad(n::text, 12, '0')), 'role', 'authenticated',
    'amr', jsonb_build_array(jsonb_build_object('method', 'oauth', 'timestamp', extract(epoch from now())::bigint))
  )::text, true);
$$;
insert into private.allowed_domains values ('ym.test');
insert into private.it_admins values ('it@ym.test');
insert into auth.users (id, aud, role, email) values
  ('93000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'member@ym.test'),
  ('93000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'it@ym.test');
insert into auth.identities (id, user_id, provider_id, identity_data, provider)
select gen_random_uuid(), u.id, u.id::text, jsonb_build_object(
  'email', u.email, 'email_verified', true, 'custom_claims', jsonb_build_object('hd', 'ym.test')), 'google'
from auth.users u where u.id::text like '93000000-%';

-- Two seeded people: one who asked for a YM email, and someone else.
create temporary table target as select id from public.users order by email limit 1;
create temporary table other as select id from public.users order by email offset 1 limit 1;
grant select on target, other to authenticated, anon;
insert into public.user_private_details (user_id, ym_email_status, ym_email)
values ((select id from target), 'needs', null)
on conflict (user_id) do update set ym_email_status = 'needs', ym_email = null;
insert into public.user_private_details (user_id, ym_email_status, ym_email)
values ((select id from other), 'has', 'taken.test@ymsisters.com')
on conflict (user_id) do update set ym_email_status = 'has', ym_email = 'taken.test@ymsisters.com';

set local role anon;
select throws_ok($$select public.set_ym_email((select id from target), 'new.test@ymsisters.com')$$, '42501', null, 'anon cannot set');
reset role;

set local role authenticated;
select pg_temp.sign_in(1);
select throws_ok($$select public.set_ym_email((select id from target), 'new.test@ymsisters.com')$$, '42501', 'IT access required', 'a member cannot set');
select pg_temp.sign_in(2);
select throws_ok($$select public.set_ym_email((select id from target), 'new.test@gmail.com')$$, '22023', null, 'only YM addresses');
select throws_ok($$select public.set_ym_email(gen_random_uuid(), 'new.test@ymsisters.com')$$, 'P0002', null, 'unknown person is refused');
select throws_ok($$select public.set_ym_email((select id from target), 'Taken.Test@ymsisters.com')$$, '23505', null, 'address already used by someone else');
select lives_ok($$select public.set_ym_email((select id from target), '  New.Test@YMsisters.com ')$$, 'IT can set');
select lives_ok($$select public.set_ym_email((select id from target), 'new.test@ymsisters.com')$$, 'setting it again is fine');
select throws_ok($$update public.user_private_details set ym_email = null$$, '42501', null, 'IT still cannot update rows directly');
reset role;

select results_eq(
  $$select ym_email_status, ym_email from public.user_private_details where user_id = (select id from target)$$,
  $$values ('has'::text, 'new.test@ymsisters.com'::text)$$,
  'profile has the new address and no longer needs one');
select is(
  (select count(*)::int from public.audit_log where action = 'set_ym_email' and entity_id = (select id from target)), 2,
  'each change is audited');
select is(
  (select details ->> 'previous_status' from public.audit_log where action = 'set_ym_email' and entity_id = (select id from target) order by id limit 1),
  'needs', 'audit keeps the earlier status');

select * from finish();
rollback;
