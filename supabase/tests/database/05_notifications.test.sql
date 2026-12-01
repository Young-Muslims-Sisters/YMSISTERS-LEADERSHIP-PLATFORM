-- SRC email fallback and sending. Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into public.subregions (id, code, name) values
  ('20000000-0000-0000-0000-000000000011', 'TEST-ROUTED', 'Routed'),
  ('20000000-0000-0000-0000-000000000012', 'TEST-UNROUTED', 'Unrouted');
insert into public.src_email_routes (subregion_id, recipient_email) values
  ('20000000-0000-0000-0000-000000000011', 'src-routed@example.test');
insert into private.notification_recipients (kind, recipient_email) values
  ('fallback', 'fallback@example.test'), ('ym_email_request', 'it@example.test')
on conflict (kind) do update set recipient_email = excluded.recipient_email;
insert into public.regions (id, code, name) values
  ('10000000-0000-0000-0000-000000000011', 'TEST-LED', 'Led'),
  ('10000000-0000-0000-0000-000000000012', 'TEST-UNLED', 'Unled');
insert into private.region_email_routes (region_id, recipient_email) values
  ('10000000-0000-0000-0000-000000000011', 'rl-led@example.test');

create function pg_temp.submit(first text, email text, subregion uuid, ym text default 'has', region uuid default null) returns uuid language sql as $$
  select (public.submit_annual_form(jsonb_build_object(
    'cycle_year', 2027, 'first_name', first, 'last_name', 'Notify', 'email', email,
    'subregion_id', subregion, 'region_id', region, 'involvement', 'cloud',
    'answers', jsonb_build_object('submitted', jsonb_build_object('ymEmailStatus', ym)))) ->> 'submission_id')::uuid
$$;
create temporary table s (label text primary key, id uuid) on commit drop;
insert into s values
  ('routed', pg_temp.submit('Routed', 'routed@example.test', '20000000-0000-0000-0000-000000000011')),
  ('unrouted', pg_temp.submit('Unrouted', 'unrouted@example.test', '20000000-0000-0000-0000-000000000012', 'needs')),
  ('led', pg_temp.submit('Led', 'led@example.test', null, 'has', '10000000-0000-0000-0000-000000000011')),
  ('unled', pg_temp.submit('Unled', 'unled@example.test', null, 'has', '10000000-0000-0000-0000-000000000012'));

select is((select recipient_email from public.notification_deliveries where submission_id = (select id from s where label = 'routed')),
  'src-routed@example.test', 'a subregion with an SRC emails that SRC');
select is((select array[recipient_email, status] from public.notification_deliveries where submission_id = (select id from s where label = 'unrouted') and kind = 'src_group'),
  array['fallback@example.test', 'queued'], 'a subregion without an SRC emails the fallback');
select is((select recipient_email from public.notification_deliveries where submission_id = (select id from s where label = 'led')),
  'rl-led@example.test', 'a region-only answer emails that region''s Regional Lead');
select is((select recipient_email from public.notification_deliveries where submission_id = (select id from s where label = 'unled')),
  'fallback@example.test', 'a region without a Regional Lead emails the fallback');

select is((select array_agg(kind order by kind) from public.notification_deliveries where submission_id = (select id from s where label = 'unrouted')),
  array['src_group', 'ym_email_request'], 'needing a YM email also alerts IT');
select is((select count(*)::int from public.notification_deliveries where submission_id = (select id from s where label = 'routed')),
  1, 'having a YM email sends no alert');

-- Claiming: each email is handed out once.
select is((select count(*)::int from public.claim_notification_deliveries(20, (select id from s where label = 'routed'))), 1, 'queued email is claimed');
select is((select count(*)::int from public.claim_notification_deliveries(20, (select id from s where label = 'routed'))), 0, 'a claimed email is not claimed again');

select public.finish_notification_delivery(d.id, 'smtp down', null)
from public.notification_deliveries d where submission_id = (select id from s where label = 'routed');
select is((select array[status, last_error] from public.notification_deliveries where submission_id = (select id from s where label = 'routed')),
  array['failed', 'smtp down'], 'a failed send is recorded');
select is((select count(*)::int from public.claim_notification_deliveries(20, (select id from s where label = 'routed'))), 0, 'a failed email waits before retrying');

update public.notification_deliveries set next_attempt_at = now() where submission_id = (select id from s where label = 'routed');
select public.finish_notification_delivery(d.id, null, 'msg-1')
from public.claim_notification_deliveries(20, (select id from s where label = 'routed')) d;
select is((select array[status, provider_message_id] from public.notification_deliveries where submission_id = (select id from s where label = 'routed')),
  array['sent', 'msg-1'], 'a retried email is sent');
select is((select count(*)::int from public.claim_notification_deliveries(20, (select id from s where label = 'routed'))), 0, 'a sent email is never claimed again');

set local role authenticated;
select throws_ok('select public.claim_notification_deliveries()', '42501', null, 'signed-in users cannot claim emails');
reset role;

select * from finish();
rollback;
