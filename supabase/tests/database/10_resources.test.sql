-- Resources: everyone with access reads them, only editors change them.
begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

-- Fixtures: 1 is a member, 2 a resource editor, 3 an IT admin, 4 signs in from another domain.
insert into private.allowed_domains values ('ym.test');
insert into private.it_admins values ('p3@ym.test');
insert into private.resource_editors values ('p2@ym.test'), ('p4@outside.test');
insert into auth.users (id, aud, role, email)
select format('92000000-0000-0000-0000-%s', lpad(n::text, 12, '0'))::uuid, 'authenticated', 'authenticated',
       'p' || n || case when n = 4 then '@outside.test' else '@ym.test' end
from generate_series(1, 4) n;
insert into auth.identities (id, user_id, provider_id, identity_data, provider)
select gen_random_uuid(), id, id::text,
  jsonb_build_object('email', email, 'email_verified', true, 'custom_claims', jsonb_build_object('hd', split_part(email, '@', 2))), 'google'
from auth.users where id::text like '92000000-%';
update private.resource_access set is_open = true;
insert into public.resources (title, url, kind, category_slug) values ('Listed', 'https://ym.test/listed', 'google_doc', 'policies');
insert into public.finance_pages (slug, repo, file, html, commit_sha, changed_at) values ('test', 'owner/repo', 'page.html', '<html></html>', 'abc', now());

create function pg_temp.sign_in(n int) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object(
    'sub', format('92000000-0000-0000-0000-%s', lpad(n::text, 12, '0')), 'role', 'authenticated',
    'amr', jsonb_build_array(jsonb_build_object('method', 'oauth', 'timestamp', extract(epoch from now())::bigint))
  )::text, true);
$$;
create function pg_temp.add(url text, title text default 'Guide') returns void language sql as $$
  insert into public.resources (title, url, kind, category_slug) values (title, url, 'google_doc', 'policies');
$$;

-- ------------------------------------------------------------ signed out
set local role anon;
select throws_ok('select * from public.resources', '42501', null, 'signed-out visitors cannot read resources');
select throws_ok('select slug, html, changed_at from public.finance_pages', '42501', null, 'signed-out visitors cannot read finance pages');
select throws_ok('select public.can_edit_resources()', '42501', null, 'signed-out visitors cannot ask about editing');
reset role;

-- ------------------------------------------------------------ outside accounts
set local role authenticated;
select pg_temp.sign_in(4);
select is_empty('select * from public.resources', 'an outside account sees no resources');
select is_empty('select slug, html, changed_at from public.finance_pages', 'an outside account sees no finance pages');
select is(public.can_edit_resources(), false, 'an outside account cannot edit, even if listed');

-- ------------------------------------------------------------ members
select pg_temp.sign_in(1);
select isnt_empty('select * from public.resources', 'members see resources');
select isnt_empty('select * from public.resource_categories', 'members see categories');
select isnt_empty('select slug, html, changed_at from public.finance_pages', 'members see finance pages');
select throws_ok('select repo from public.finance_pages', '42501', null, 'members cannot see which repo a page comes from');
select is(public.can_edit_resources(), false, 'members are not editors');
select throws_ok($$select pg_temp.add('https://ym.test/member')$$, '42501', null, 'members cannot add');
select is_empty($$update public.resources set title = 'x' returning 1$$, 'members cannot change');
select is_empty('delete from public.resources returning 1', 'members cannot remove');
select throws_ok($$update public.finance_pages set html = 'x'$$, '42501', null, 'members cannot write finance pages');

-- ------------------------------------------------------------ editors
select pg_temp.sign_in(2);
select is(public.can_edit_resources(), true, 'a listed email is an editor');
select lives_ok($$select pg_temp.add('https://ym.test/guide')$$, 'editors add');
select throws_ok($$select pg_temp.add('https://ym.test/guide')$$, '23505', null, 'the same link is not listed twice');
select throws_ok($$select pg_temp.add('javascript:alert(1)')$$, '23514', null, 'only https links are accepted');
select isnt_empty($$update public.resources set title = 'New' where url = 'https://ym.test/guide' returning 1$$, 'editors change');
select isnt_empty($$delete from public.resources where url = 'https://ym.test/guide' returning 1$$, 'editors remove');
select throws_ok($$update public.finance_pages set html = 'x'$$, '42501', null, 'editors cannot write finance pages');
select pg_temp.sign_in(3);
select lives_ok($$select pg_temp.add('https://ym.test/it')$$, 'IT admins can edit too');
reset role;

-- ------------------------------------------------------------ while it is being tested
update private.resource_access set is_open = false;
set local role authenticated;
select pg_temp.sign_in(1);
select is(public.can_see_resources(), false, 'members do not see Resources before it opens');
select is_empty('select 1 from public.resources', 'members cannot read resources before it opens');
select is_empty('select slug from public.finance_pages', 'members cannot read finance pages before it opens');
select pg_temp.sign_in(2);
select isnt_empty('select 1 from public.resources', 'editors can test it before it opens');
select throws_ok($$insert into public.finance_pages (slug, repo, file) values ('x', 'a/b', 'c.html')$$, '42501', null, 'editors cannot add finance pages directly');
reset role;

select is((select array_agg(action order by id) from public.audit_log where details ->> 'url' = 'https://ym.test/guide' and details ->> 'by' = 'p2@ym.test'),
  array['insert_resource', 'update_resource', 'delete_resource'], 'every change is recorded with who made it');

select * from finish();
rollback;
