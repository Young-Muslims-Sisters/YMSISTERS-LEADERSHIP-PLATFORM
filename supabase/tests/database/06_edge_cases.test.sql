-- Repeat submissions, deletes and emails. Run with: supabase test db
-- Relies on supabase/seed.sql (fictional data).
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

create function pg_temp.sign_in(n int) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object(
    'sub', format('93000000-0000-0000-0000-%s', lpad(n::text, 12, '0')), 'role', 'authenticated',
    'amr', jsonb_build_array(jsonb_build_object('method', 'oauth', 'timestamp', extract(epoch from now())::bigint))
  )::text, true);
$$;
insert into private.allowed_domains values ('edge.test');
insert into private.it_admins values ('it@edge.test');
insert into auth.users (id, aud, role, email) values
  ('93000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'it@edge.test');
insert into auth.identities (id, user_id, provider_id, identity_data, provider)
select gen_random_uuid(), u.id, u.id::text, jsonb_build_object(
  'email', u.email, 'email_verified', true, 'custom_claims', jsonb_build_object('hd', 'edge.test')), 'google'
from auth.users u where u.id::text like '93000000-%';

insert into private.notification_recipients (kind, recipient_email) values
  ('fallback', 'fallback@example.test'), ('ym_email_request', 'it@example.test')
on conflict (kind) do update set recipient_email = excluded.recipient_email;

create function pg_temp.submit(email text, first text default 'Edge', nn_code text default 'EXPANSION-WASHINGTON-BOTHELL', ym text default 'needs')
returns jsonb language sql as $$
  select public.submit_annual_form(jsonb_build_object(
    'cycle_year', 2027, 'first_name', first, 'last_name', 'Case', 'email', email,
    'neighbor_net_id', (select id from public.neighbor_nets where code = nn_code), 'involvement', 'cloud',
    'answers', jsonb_build_object('submitted', jsonb_build_object('ymEmailStatus', ym))))
$$;
create function pg_temp.person(email text) returns uuid language sql as $$
  select id from public.users where lower(email) = lower($1)
$$;
create temporary table r (label text primary key, result jsonb) on commit drop;

-- Bothell is Expansion, so it goes to the fallback, not West's Regional Lead.
insert into r values ('first', pg_temp.submit('edge@example.test'));
select is((select r2.code from public.users u join public.regions r2 on r2.id = u.region_id where u.id = pg_temp.person('edge@example.test')),
  'EXPANSION', 'Bothell answers are in Expansion');
select is((select recipient_email from public.notification_deliveries d join public.annual_submissions s on s.id = d.submission_id
  where s.user_id = pg_temp.person('edge@example.test') and d.kind = 'src_group'),
  'fallback@example.test', 'Bothell emails the fallback');

-- Filling the form twice: one person, two responses, one email each time.
insert into r values ('second', pg_temp.submit('  EDGE@Example.test ', 'Edgy'));
select is((select count(*)::int from public.users where lower(email) = 'edge@example.test'), 1, 'filling the form twice keeps one person');
select is((select (result ->> 'revision')::int from r where label = 'second'), 2, 'the second form is update 2');
select is((select first_name from public.users where id = pg_temp.person('edge@example.test')), 'Edgy', 'the directory shows the latest answers');
select is((select count(*)::int from public.annual_submissions where user_id = pg_temp.person('edge@example.test')), 2, 'both responses are kept for IT');
select is((select count(*)::int from public.notification_deliveries d join public.annual_submissions s on s.id = d.submission_id
  where s.user_id = pg_temp.person('edge@example.test')), 4, 'each response queues one SRC email and one YM email alert');

-- Someone else with the same name is flagged, never merged.
insert into r values ('lookalike', pg_temp.submit('other-edge@example.test', 'Edgy'));
select is((select result ->> 'identity_match' from r where label = 'lookalike'), 'possible_duplicate', 'same name, other email is flagged');
select isnt(pg_temp.person('other-edge@example.test'), pg_temp.person('edge@example.test'), 'the look-alike is a separate person');

-- Deleting while emails are waiting, and while one is mid-send.
create temporary table edge as
  select pg_temp.person('edge@example.test') as id,
    array(select d.id from public.notification_deliveries d join public.annual_submissions s on s.id = d.submission_id
          where s.user_id = pg_temp.person('edge@example.test')) as deliveries,
    array(select s.id from public.annual_submissions s where s.user_id = pg_temp.person('edge@example.test')) as submissions;
grant select on edge to authenticated;
select is((select count(*)::int from public.claim_notification_deliveries(1, (select submissions[1] from edge))), 1,
  'one of their emails is mid-send');

set local role authenticated;
select pg_temp.sign_in(1);
select is(public.my_access(), 'it_admin', 'IT signs in');
select lives_ok('select public.delete_person((select id from edge))', 'IT deletes the person');
reset role;

select is_empty('select 1 from public.users where id = (select id from edge)', 'the profile is gone');
select is_empty('select 1 from public.annual_submissions where id in (select unnest(submissions) from edge)', 'both responses are gone');
select is_empty('select 1 from public.notification_deliveries where id in (select unnest(deliveries) from edge)', 'their waiting emails are gone');
select is_empty($$select 1 from public.claim_notification_deliveries(500) d where d.submission_id in (select unnest(submissions) from edge)$$,
  'no email about them can be sent');
select lives_ok($$select public.finish_notification_delivery((select deliveries[1] from edge), null, 'late')$$,
  'a send that finishes after the delete is ignored');
select isnt_empty($$select 1 from public.notification_deliveries d join public.annual_submissions s on s.id = d.submission_id
  where s.user_id = pg_temp.person('other-edge@example.test')$$, 'the look-alike''s emails are untouched');
select isnt(pg_temp.person('other-edge@example.test'), null, 'the look-alike is not deleted');

-- Filling the form again after being deleted starts fresh.
insert into r values ('after_delete', pg_temp.submit('edge@example.test'));
select is((select result ->> 'identity_match' from r where label = 'after_delete'), 'new',
  'after a delete, the same email makes a new person');
select isnt(pg_temp.person('edge@example.test'), (select id from edge), 'the new person has a new ID');

select * from finish();
rollback;
