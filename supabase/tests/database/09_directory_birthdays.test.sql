-- Birthdays in the directory: month and day only. Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

create temporary table r (label text primary key, result jsonb) on commit drop;
create function pg_temp.submit(l text, email text, answers jsonb) returns void language sql as $$
  insert into r select l, public.submit_annual_form(jsonb_build_object(
    'cycle_year', 2027, 'first_name', 'Birthday', 'last_name', 'Testcase', 'email', email,
    'involvement', 'cloud', 'subregion_id', (select id from public.subregions order by code limit 1), 'current_positions', '[]'::jsonb, 'previous_positions', '[]'::jsonb,
    'tags', '[]'::jsonb, 'answers', answers));
$$;
create function pg_temp.born(l text) returns smallint[] language sql as $$
  select array[u.birth_month, u.birth_day] from public.users u where u.id = (select (result ->> 'user_id')::uuid from r where label = l)
$$;

select pg_temp.submit('first', 'birthday.test@example.test', '{"birthday": "2004-03-16"}');
select is(pg_temp.born('first'), array[3, 16]::smallint[], 'month and day copied from the submission');

select pg_temp.submit('again', 'birthday.test@example.test', '{"birthday": "2004-11-02"}');
select is(pg_temp.born('first'), array[11, 2]::smallint[], 'a later submission updates them');

select pg_temp.submit('bad', 'birthday.bad@example.test', '{"birthday": "not a date"}');
select is(pg_temp.born('bad'), array[null, null]::smallint[], 'an unreadable birthday is skipped, not an error');

select hasnt_column('public', 'users', 'birthday', 'the year of birth is not on the profile');
select col_type_is('public', 'users', 'birth_month', 'smallint', 'only the month is stored');

select * from finish();
rollback;
