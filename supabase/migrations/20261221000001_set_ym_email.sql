-- IT records the YM email it created for someone who asked for one.
-- The address goes straight onto their profile (and so into the directory),
-- and the "needs a YM email" flag clears. The audit log keeps who did it.
create function public.set_ym_email(person_id uuid, new_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(new_email));
  v_previous text;
begin
  if not private.is_it_admin() then
    raise exception 'IT access required' using errcode = '42501';
  end if;
  if v_email is null or v_email !~ '^[^@\s]+@ymsisters\.com$' then
    raise exception 'Enter an @ymsisters.com address' using errcode = '22023';
  end if;
  perform 1 from public.users where id = person_id for update;
  if not found then
    raise exception 'Person not found' using errcode = 'P0002';
  end if;
  -- Sign-in and event access match on this address, so it must belong to one person.
  if exists (
    select 1 from public.user_private_details d where lower(d.ym_email) = v_email and d.user_id <> person_id
    union all
    select 1 from public.users u where lower(u.email) = v_email and u.id <> person_id
  ) then
    raise exception 'Another person already uses that email' using errcode = '23505';
  end if;

  select ym_email_status into v_previous from public.user_private_details where user_id = person_id;

  insert into public.user_private_details (user_id, ym_email_status, ym_email)
  values (person_id, 'has', v_email)
  on conflict (user_id) do update set ym_email_status = 'has', ym_email = excluded.ym_email;

  insert into public.audit_log (action, entity, entity_id, details)
  values ('set_ym_email', 'users', person_id, jsonb_build_object(
    'actor_auth_id', (select auth.uid()), 'previous_status', v_previous, 'ym_email', v_email));
end;
$$;
revoke all on function public.set_ym_email(uuid, text) from public, anon;
grant execute on function public.set_ym_email(uuid, text) to authenticated;
