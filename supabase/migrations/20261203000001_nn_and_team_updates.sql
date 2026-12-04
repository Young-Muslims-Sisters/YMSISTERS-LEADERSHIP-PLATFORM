-- Leadership feedback 2026-12-03: retired NeighborNets, Georgia names, and
-- Societal Impact split into four national teams. MYI is the same team as
-- Muslim Youth Issues, so it goes and the interest uses the written-out name.
-- Nobody had chosen the removed rows; the guards keep any row someone still uses.
-- No-op on an empty database (reference seed runs after migrations).

delete from public.neighbor_nets nn
where nn.code in ('GEORGIA-ATLANTA', 'GEORGIA-DULUTH', 'HOUSTON-MAS-KATY', 'NJN-ROCKLAND', 'NJC-MONMOUTH')
  and not exists (select 1 from public.users u where u.neighbor_net_id = nn.id)
  and not exists (select 1 from public.role_assignments ra where ra.neighbor_net_id = nn.id);

update public.neighbor_nets set name = 'Fayetteville' where code = 'GEORGIA-FAYETTE';

insert into public.neighbor_nets (subregion_id, code, name)
select s.id, 'GEORGIA-JOHNS-CREEK', 'Johns Creek' from public.subregions s where s.code = 'GEORGIA'
on conflict (code) do nothing;

delete from public.teams t
where t.code in ('SI', 'MYI')
  and not exists (select 1 from public.role_assignments ra where ra.team_id = t.id or ra.portfolio_team_id = t.id);

insert into public.teams (code, name, scope)
select v.code, v.name, 'national'
from (values
  ('SI_NATIONAL_PROJECTS', 'Societal Impact – National Projects'),
  ('SI_LOCAL_EFFORTS', 'Societal Impact – Local Efforts'),
  ('SI_CIVIC_ENGAGEMENT', 'Societal Impact – Civic Engagement'),
  ('SI_MUSLIM_YOUTH_ISSUES', 'Societal Impact – Muslim Youth Issues')
) as v (code, name)
where exists (select 1 from public.teams)
on conflict (code) do nothing;

update public.profile_tags set label = 'Muslim Youth Issues'
where kind = 'interest' and label = 'MYI'
  and not exists (select 1 from public.profile_tags where kind = 'interest' and lower(label) = 'muslim youth issues');
