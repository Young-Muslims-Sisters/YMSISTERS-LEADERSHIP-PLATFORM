-- The year someone joined YM, shown in the directory. Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

create temporary table r (label text primary key, result jsonb) on commit drop;
create function pg_temp.submit(l text, answers jsonb) returns void language sql as $$
  insert into r select l, public.submit_annual_form(jsonb_build_object(
    'cycle_year', 2027, 'first_name', 'Joined', 'last_name', 'Testcase', 'email', 'joined.test@example.test',
    'involvement', 'cloud', 'subregion_id', (select id from public.subregions order by code limit 1), 'current_positions', '[]'::jsonb, 'previous_positions', '[]'::jsonb,
    'tags', '[]'::jsonb, 'answers', answers));
$$;
create function pg_temp.joined() returns integer language sql as $$
  select joined_year::integer from public.users where email = 'joined.test@example.test'
$$;

select pg_temp.submit('first', '{"submitted": {"joinedYear": "2019"}}');
select is(pg_temp.joined(), 2019, 'copied from the submission');
select pg_temp.submit('again', '{"submitted": {"joinedYear": "2018"}}');
select is(pg_temp.joined(), 2018, 'a later submission updates it');
select pg_temp.submit('unasked', '{"submitted": {}}');
select is(pg_temp.joined(), 2018, 'a submission without a year keeps it');
select pg_temp.submit('bad', '{"submitted": {"joinedYear": "soon"}}');
select is(pg_temp.joined(), 2018, 'an unreadable year is skipped, not an error');

select * from finish();
rollback;
