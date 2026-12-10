-- The public form now asks for a shared access code (docs/README.md, "Release phases").
-- Wrong codes are logged per connection so repeated guesses can be blocked.
-- client_key is a keyed hash of the IP address, never the address itself.

create table public.form_access_failures (
  id         uuid primary key default gen_random_uuid(),
  client_key text not null,
  created_at timestamptz not null default now()
);
create index form_access_failures_client_idx on public.form_access_failures (client_key, created_at desc);

alter table public.form_access_failures enable row level security;
-- No policies and no grants: only the server (service_role) uses this table.
revoke all on public.form_access_failures from anon, authenticated;
