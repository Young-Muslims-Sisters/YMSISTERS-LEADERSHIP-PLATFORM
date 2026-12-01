-- Who gets the SRC notification email, 2027. Run on the LIVE database only
-- (local uses the fake addresses in seed.sql). Safe to re-run.

-- One SRC per subregion.
insert into public.src_email_routes (subregion_id, recipient_email)
select s.id, v.email
from (values
  ('CONNECTICUT', 'yaqeen.el@ymsisters.com'),
  ('CHICAGO',     'yumna.alikhan@ymsisters.com'),
  ('DALLAS',      'sulphia.iqbal@ymsisters.com'),
  ('HOUSTON',     'nadia.siddiqi@ymsisters.com'),
  ('FLORIDA',     'maryam.hoosain@ymsisters.com'),
  ('GEORGIA',     'wardah.siraj@ymsisters.com'),
  ('VIRGINIA',    'ayesha.shaik@ymsisters.com'),
  ('NY-WEST',     'uswa@ymsisters.com'),
  ('NY-EAST',     'loubna.bensmail@ymsisters.com'),
  ('NJN',         'reem.abouganba@ymsisters.com'),
  ('NJC',         'saadia.shaik@ymsisters.com'),
  ('NJS',         'simra.arshad@ymsisters.com')
) as v (code, email)
join public.subregions s on s.code = v.code
on conflict (subregion_id) do update set recipient_email = excluded.recipient_email;

-- Regional Leads get region-only answers (no subregion) in their region.
insert into private.region_email_routes (region_id, recipient_email)
select r.id, v.email
from (values
  ('EAST', 'ahlam.nure@ymsisters.com'),
  ('WEST', 'farida.elmasry@ymsisters.com')
) as v (code, email)
join public.regions r on r.code = v.code
on conflict (region_id) do update set recipient_email = excluded.recipient_email;

-- Everyone else (Louisiana, Maryland, Massachusetts, and Expansion answers),
-- and who is told when someone needs a YM email created.
insert into private.notification_recipients (kind, recipient_email) values
  ('fallback', 'aleeza.bhatti@ymsisters.com'),
  ('ym_email_request', 'aleeza.bhatti@ymsisters.com')
on conflict (kind) do update set recipient_email = excluded.recipient_email;

-- Check: should list all 15 subregions, each with an address.
select s.name, coalesce(r.recipient_email,
  (select recipient_email from private.notification_recipients where kind = 'fallback') || ' (fallback)') as recipient
from public.subregions s left join public.src_email_routes r on r.subregion_id = s.id
order by s.name;

select r.name, coalesce(e.recipient_email, '(fallback)') as recipient
from public.regions r left join private.region_email_routes e on e.region_id = r.id
order by r.name;
