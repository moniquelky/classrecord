-- Optional: run AFTER supabase-schema.sql to pre-fill your real setup.
-- Prices left as 0 where you hadn't told me the number yet — edit them
-- in the app's Manage screen once loaded.

with s_tennis as (
  insert into sports (name, icon, color, sort_order) values ('Tennis', 'tennis', '#C9D94A', 1)
  returning id
), s_basketball as (
  insert into sports (name, icon, color, sort_order) values ('Basketball', 'basketball', '#D9752B', 2)
  returning id
), s_pickleball as (
  insert into sports (name, icon, color, sort_order) values ('Pickleball', 'pickleball', '#33C7C0', 3)
  returning id
), s_swimming as (
  insert into sports (name, icon, color, sort_order) values ('Swimming', 'swimming', '#3E9AE0', 4)
  returning id
),

p_kelvin as (
  insert into providers (sport_id, name) select id, 'Kelvin Sir' from s_tennis returning id
), p_taipo as (
  insert into providers (sport_id, name) select id, '大埔體育館' from s_tennis returning id
), p_bvo as (
  insert into providers (sport_id, name) select id, 'BVO' from s_basketball returning id
), p_school as (
  insert into providers (sport_id, name) select id, '校隊' from s_basketball returning id
), p_carson as (
  insert into providers (sport_id, name) select id, 'Carson Sir' from s_pickleball returning id
), p_miranda as (
  insert into providers (sport_id, name) select id, 'Miranda 教練' from s_swimming returning id
)

insert into plans (provider_id, label, mode, total_sessions, package_price, default_hours, price_matrix, monthly_price, period)
select id, '1對1 (單堂)', 'per_session', null, null, 1,
  '[{"hours":1,"group_size":1,"price":0}]'::jsonb, null, null
from p_kelvin
union all
select id, '1對2 (10堂)', 'package', 10, 0, 1, null, null, null
from p_kelvin
union all
select id, '每月', 'subscription', null, null, 2, null, 200, 'monthly'
from p_taipo
union all
select id, '12堂包', 'package', 12, 2399, 2, null, null, null
from p_bvo
union all
select id, '學期費', 'subscription', null, null, 2, null, 0, 'semester'
from p_school
union all
select id, '單堂 (1hr, 1對1)', 'per_session', null, null, 1,
  '[{"hours":1,"group_size":1,"price":0},{"hours":1,"group_size":2,"price":0},{"hours":2,"group_size":1,"price":0},{"hours":2,"group_size":2,"price":0}]'::jsonb,
  null, null
from p_carson
union all
select id, '1對1 (4堂)', 'package', 4, 2000, 1, null, null, null
from p_miranda;
