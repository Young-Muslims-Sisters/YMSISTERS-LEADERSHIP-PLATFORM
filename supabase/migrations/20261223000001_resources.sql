-- Resources: links to handbooks, guides, reports and forms, plus the finance team's own pages.
--
-- Members: anyone who can see the directory can see every resource, once Resources is open:
--   update private.resource_access set is_open = true;
--   Until then only editors see it, so it can be tested on the live site.
-- Editors: IT admins, and emails in private.resource_editors, can add, change and remove them.
--   insert into private.resource_editors values ('name@ymsisters.com');

-- Tables --------------------------------------------------------------------

-- The list beside the table, shown A to Z.
create table public.resource_categories (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null unique
);

insert into public.resource_categories (slug, name) values
  ('annual-planning', 'Annual Planning & Muhasabah'),
  ('branding',        'Branding & Marketing'),
  ('finance',         'Finance'),
  ('fundraising',     'Fundraising'),
  ('halaqah',         'Halaqah Toolkits'),
  ('onboarding',      'Onboarding & Offboarding'),
  ('policies',        'Policies'),
  ('reports',         'Reports'),
  ('safety',          'Safety Guidelines'),
  ('societal-impact', 'Societal Impact'),
  ('tarbiyah',        'Tarbiyah');

create table public.resources (
  id            uuid primary key default gen_random_uuid(),
  title         text not null check (title = btrim(title) and char_length(title) between 1 and 160),
  -- An outside link, or a page of this platform.
  url           text not null unique check (char_length(url) <= 2000 and (url ~ '^https://[^[:space:]]+$' or url ~ '^/resources(/[a-z0-9-]+)+$')),
  kind          text not null check (kind in ('google_doc', 'google_sheet', 'google_slides', 'google_form', 'drive_folder',
                                              'pdf', 'word', 'video', 'form', 'web_page', 'file')),
  category_slug text not null references public.resource_categories (slug),
  updated_on    date, -- when the content last changed, if known
  is_pinned     boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index resources_category_idx on public.resources (category_slug);
create trigger resources_updated_at before update on public.resources
  for each row execute function private.set_updated_at();

-- Finance handbooks and reports: web pages kept in the finance team's GitHub repos. The site shows the latest
-- working copy of each at /resources/finance/<slug>. See docs/RESOURCES.md.
create table public.finance_pages (
  slug       text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  repo       text not null check (repo ~ '^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$'),
  file       text not null check (file ~ '\.html$'),
  html       text, -- empty until the first copy arrives
  commit_sha text,
  changed_at timestamptz, -- when its authors last changed it
  checked_at timestamptz not null default 'epoch',
  unique (repo, file),
  check ((html is null) = (commit_sha is null) and (html is null) = (changed_at is null))
);

create table private.resource_editors (
  email text primary key check (email = lower(btrim(email)))
);

create table private.resource_access (
  only_row boolean primary key default true check (only_row),
  is_open  boolean not null
);
insert into private.resource_access (is_open) values (false);

-- Access ----------------------------------------------------------------------

create function private.can_edit_resources()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.current_platform_role() = 'it_admin'
      or exists (select 1 from private.resource_editors e where e.email = private.current_ym_email());
$$;

create function public.can_edit_resources()
returns boolean
language sql
stable
set search_path = ''
as $$ select private.can_edit_resources(); $$;

create function private.can_see_resources()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.can_edit_resources()
      or (private.can_view_directory() and exists (select 1 from private.resource_access where is_open));
$$;

create function public.can_see_resources()
returns boolean
language sql
stable
set search_path = ''
as $$ select private.can_see_resources(); $$;

alter table public.resource_categories enable row level security;
alter table public.resources           enable row level security;
alter table public.finance_pages       enable row level security;
revoke all on public.resource_categories, public.resources, public.finance_pages from anon, authenticated;
revoke all on private.resource_editors, private.resource_access from public, anon, authenticated;
grant select on public.resource_categories, public.resources to authenticated;
-- Not the repo names: a private repo stays between IT and the finance team.
grant select (slug, html, changed_at) on public.finance_pages to authenticated;
grant insert, update, delete on public.resources to authenticated;
grant select, insert, update on public.finance_pages to service_role;

create policy "directory members see categories" on public.resource_categories
  for select to authenticated using ((select private.can_see_resources()));
create policy "directory members see finance pages" on public.finance_pages
  for select to authenticated using ((select private.can_see_resources()));
create policy "directory members see resources" on public.resources
  for select to authenticated using ((select private.can_see_resources()));
create policy "editors add resources" on public.resources
  for insert to authenticated with check ((select private.can_edit_resources()));
create policy "editors change resources" on public.resources
  for update to authenticated using ((select private.can_edit_resources())) with check ((select private.can_edit_resources()));
create policy "editors remove resources" on public.resources
  for delete to authenticated using ((select private.can_edit_resources()));

-- Every change is recorded, so a removed link can be found again.
create function private.log_resource_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.resources := case when tg_op = 'DELETE' then old else new end;
begin
  insert into public.audit_log (actor_user_id, action, entity, entity_id, details)
  values (private.current_person_id(), lower(tg_op) || '_resource', 'resources', v_row.id,
          jsonb_build_object('title', v_row.title, 'url', v_row.url, 'by', private.current_ym_email()));
  return null;
end;
$$;
create trigger resources_log_change after insert or update or delete on public.resources
  for each row execute function private.log_resource_change();

revoke all on function private.can_edit_resources(), private.can_see_resources(), private.log_resource_change() from public, anon, authenticated;
grant execute on function private.can_edit_resources(), private.can_see_resources() to authenticated;
revoke all on function public.can_edit_resources(), public.can_see_resources() from public, anon;
grant execute on function public.can_edit_resources(), public.can_see_resources() to authenticated;
