-- Decided 2026-12-21: the directory shows birthdays as month and day only
-- (e.g. March 16). The full date of birth stays in the submission, IT only.
-- Mailing addresses stay IT and National Shura only.
alter table public.users
  add column birth_month smallint check (birth_month between 1 and 12),
  add column birth_day   smallint check (birth_day between 1 and 31);

comment on column public.users.birth_month is 'Month of birth only, shown in the directory. Year stays in annual_submissions (IT only).';

-- Each accepted submission copies the month and day of the birthday it gave.
create function private.copy_birthday()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_birthday date;
begin
  begin
    v_birthday := (new.answers ->> 'birthday')::date;
  exception when others then
    return new;
  end;
  if v_birthday is not null then
    update public.users
    set birth_month = extract(month from v_birthday), birth_day = extract(day from v_birthday)
    where id = new.user_id;
  end if;
  return new;
end;
$$;
revoke all on function private.copy_birthday() from public, anon, authenticated;

create trigger annual_submissions_copy_birthday after insert on public.annual_submissions
  for each row execute function private.copy_birthday();

-- Existing people: from their latest submission with a valid birthday.
update public.users u
set birth_month = extract(month from b.birthday), birth_day = extract(day from b.birthday)
from (
  select distinct on (s.user_id) s.user_id, (s.answers ->> 'birthday')::date as birthday
  from public.annual_submissions s
  where s.answers ->> 'birthday' ~ '^\d{4}-\d{2}-\d{2}$'
  order by s.user_id, s.submitted_at desc
) b
where b.user_id = u.id;
