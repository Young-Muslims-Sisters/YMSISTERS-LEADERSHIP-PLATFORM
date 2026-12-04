-- Bothell is an Expansion NeighborNet, not West (corrected 2026-12-01).
-- People who chose it follow it to Expansion. No-op on an empty database.
with e as (select id from public.regions where code = 'EXPANSION'),
     b as (select id from public.neighbor_nets where code = 'WEST-WASHINGTON-BOTHELL')
update public.users u set region_id = e.id from e, b where u.neighbor_net_id = b.id;

with e as (select id from public.regions where code = 'EXPANSION')
update public.neighbor_nets nn set region_id = e.id, code = 'EXPANSION-WASHINGTON-BOTHELL'
from e where nn.code = 'WEST-WASHINGTON-BOTHELL';
