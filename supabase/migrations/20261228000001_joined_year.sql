-- Decided 2026-12-28: the form asks what year someone joined YM, and everyone
-- who can see the directory sees the answer.
alter table public.users
  add column joined_year smallint check (joined_year between 1950 and 2099);

comment on column public.users.joined_year is 'Year the person joined YM, from their latest submission that gave one.';

-- Each accepted submission copies the year it gave. Older forms did not ask, so they change nothing.
create function private.copy_joined_year()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_year text := new.answers -> 'submitted' ->> 'joinedYear';
begin
  if v_year ~ '^(19[5-9][0-9]|20[0-9][0-9])$' then
    update public.users set joined_year = v_year::smallint where id = new.user_id;
  end if;
  return new;
end;
$$;
revoke all on function private.copy_joined_year() from public, anon, authenticated;

create trigger annual_submissions_copy_joined_year after insert on public.annual_submissions
  for each row execute function private.copy_joined_year();
