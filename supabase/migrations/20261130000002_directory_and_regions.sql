-- Decided 2026-11-30:
-- 1. YM emails are shown in the directory (replaces the 2026-11-27 rule that
--    kept them IT and National Shura only). Mailing addresses stay private.
-- 2. MidWest is no longer a region. Its NeighborNets move to Expansion.
-- 3. Answers with a region but no subregion email that region's Regional Lead.

-- 1. YM emails for everyone who can see the directory ------------------------
create function public.directory_details()
returns table (user_id uuid, ym_email text)
language sql
stable
security definer
set search_path = ''
as $$
  select d.user_id, d.ym_email
  from public.user_private_details d
  where d.ym_email is not null and (select private.can_view_directory());
$$;
revoke all on function public.directory_details() from public, anon;
grant execute on function public.directory_details() to authenticated;

-- 2. MidWest -> Expansion (no-op on an empty database) ------------------------
with m as (select id from public.regions where code = 'MIDWEST'),
     e as (select id from public.regions where code = 'EXPANSION')
update public.neighbor_nets nn
set region_id = e.id, code = replace(nn.code, 'MIDWEST-', 'EXPANSION-')
from m, e where nn.region_id = m.id;

with m as (select id from public.regions where code = 'MIDWEST'),
     e as (select id from public.regions where code = 'EXPANSION')
update public.users u set region_id = e.id from m, e where u.region_id = m.id;

with m as (select id from public.regions where code = 'MIDWEST'),
     e as (select id from public.regions where code = 'EXPANSION')
update public.role_assignments ra set region_id = e.id from m, e where ra.region_id = m.id;

with m as (select id from public.regions where code = 'MIDWEST'),
     e as (select id from public.regions where code = 'EXPANSION')
update public.subregions s set region_id = e.id from m, e where s.region_id = m.id;

delete from public.regions where code = 'MIDWEST';

-- 3. Regional Lead emails, set by IT (see supabase/notification_recipients.sql)
create table private.region_email_routes (
  region_id       uuid primary key references public.regions (id) on delete cascade,
  recipient_email text not null check (recipient_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);

-- An SRC email with no SRC goes to the Regional Lead when the answer is
-- region-only, otherwise to the fallback.
create or replace function private.apply_notification_fallback()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kind = 'src_group' and new.recipient_email is null then
    if new.subregion_id is null then
      select r.recipient_email into new.recipient_email
      from public.annual_submissions s
      join public.users u on u.id = s.user_id
      join private.region_email_routes r on r.region_id = u.region_id
      where s.id = new.submission_id;
    end if;
    if new.recipient_email is null then
      select r.recipient_email into new.recipient_email
      from private.notification_recipients r where r.kind = 'fallback';
    end if;
    if new.recipient_email is not null then
      new.status := 'queued';
    end if;
  end if;
  return new;
end;
$$;
