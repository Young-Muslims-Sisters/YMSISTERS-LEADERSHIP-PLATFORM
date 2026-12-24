-- Who is signed in: their YM email, and the profile that uses it.

-- The Google email behind this sign-in, once current_platform_role() has accepted it.
create function private.current_ym_email()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select lower(i.identity_data ->> 'email')
  from auth.identities i
  join private.allowed_domains d on d.domain = lower(i.identity_data #>> '{custom_claims,hd}')
  where i.user_id = (select auth.uid())
    and i.provider = 'google'
    and (i.identity_data ->> 'email_verified')::boolean
    and private.current_platform_role() <> 'none'
  limit 1;
$$;

-- Their profile. Emails on the form are typed, not proven, so two profiles
-- claiming the same address match nobody until IT fixes it.
create function private.current_person_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select (array_agg(u.id))[1]
  from public.users u
  left join public.user_private_details p on p.user_id = u.id
  where (select private.current_ym_email()) in (lower(u.email), lower(p.ym_email))
  having count(*) = 1;
$$;

create function public.my_person_id()
returns uuid
language sql
stable
set search_path = ''
as $$ select private.current_person_id(); $$;

revoke all on function private.current_ym_email(), private.current_person_id() from public, anon;
grant execute on function private.current_person_id() to authenticated;
revoke all on function public.my_person_id() from public, anon;
grant execute on function public.my_person_id() to authenticated;
