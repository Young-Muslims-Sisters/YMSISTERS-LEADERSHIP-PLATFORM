-- Sending notification emails.
--
-- 1. Fixed recipients, set by IT:
--    fallback          gets the SRC email when the subregion has no SRC route
--                      (or the answer is region-only). Unset = "no route".
--    ym_email_request  is told when someone says they need a YM email.
-- 2. claim/finish functions let the app send each queued email once, with
--    retries, even if two senders run at the same time.

create table private.notification_recipients (
  kind            text primary key check (kind in ('fallback', 'ym_email_request')),
  recipient_email text not null check (recipient_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);

alter table public.notification_deliveries drop constraint notification_deliveries_kind_check;
alter table public.notification_deliveries add constraint notification_deliveries_kind_check
  check (kind in ('src_group', 'ym_email_request'));

create or replace function private.apply_notification_fallback()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kind = 'src_group' and new.recipient_email is null then
    select r.recipient_email into new.recipient_email
    from private.notification_recipients r where r.kind = 'fallback';
    if new.recipient_email is not null then
      new.status := 'queued';
    end if;
  end if;
  return new;
end;
$$;

create trigger notification_deliveries_fallback before insert on public.notification_deliveries
  for each row execute function private.apply_notification_fallback();

-- "No, I need one" on the YM email question queues an alert for IT.
create or replace function private.queue_ym_email_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recipient text;
begin
  if new.answers -> 'submitted' ->> 'ymEmailStatus' = 'needs' then
    select r.recipient_email into v_recipient
    from private.notification_recipients r where r.kind = 'ym_email_request';
    if v_recipient is not null then
      insert into public.notification_deliveries (submission_id, kind, recipient_email, status)
      values (new.id, 'ym_email_request', v_recipient, 'queued');
    end if;
  end if;
  return new;
end;
$$;

create trigger annual_submissions_ym_email_request after insert on public.annual_submissions
  for each row execute function private.queue_ym_email_request();

-- Up to p_limit due emails, marked "sending" so no other sender picks them.
-- A row left in "sending" (sender crashed mid-send) is not retried
-- automatically: it may already have gone out, so IT checks it by hand.
create or replace function public.claim_notification_deliveries(p_limit integer default 20, p_submission_id uuid default null)
returns setof public.notification_deliveries
language sql
security definer
set search_path = ''
as $$
  update public.notification_deliveries d
  set status = 'sending', attempts = d.attempts + 1
  where d.id in (
    select id from public.notification_deliveries
    where status in ('queued', 'failed') and next_attempt_at <= now() and attempts < 5
      and (p_submission_id is null or submission_id = p_submission_id)
    order by next_attempt_at
    limit p_limit
    for update skip locked
  )
  returning d.*;
$$;

-- Records the result of one send. Failures retry after 5, 20, 45, 80 minutes.
create or replace function public.finish_notification_delivery(p_id uuid, p_error text default null, p_message_id text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notification_deliveries
  set status = case when p_error is null then 'sent' else 'failed' end,
      sent_at = case when p_error is null then now() end,
      provider_message_id = p_message_id,
      last_error = left(p_error, 500),
      next_attempt_at = now() + make_interval(mins => 5 * attempts * attempts)
  where id = p_id and status = 'sending';
$$;

revoke execute on function public.claim_notification_deliveries(integer, uuid), public.finish_notification_delivery(uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.claim_notification_deliveries(integer, uuid), public.finish_notification_delivery(uuid, text, text)
  to service_role;
