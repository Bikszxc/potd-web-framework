-- Made-up data for local development. Never run this on a live project.
--
-- Every account below signs in at /dev-login (see docs/setup.md). None are real people.

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
)
select '00000000-0000-0000-0000-000000000000', id::uuid, 'authenticated', 'authenticated', email, '', now(),
  '{"provider": "email", "providers": ["email"]}'::jsonb, jsonb_build_object('full_name', name), now(), now(), '', '', '', ''
from (values
  ('11111111-1111-4111-8111-111111111111', 'admin@example.test', 'Test Admin'),
  ('22222222-2222-4222-8222-222222222222', 'alice@example.test', 'Test Alice'),
  ('33333333-3333-4333-8333-333333333333', 'bob@example.test', 'Test Bob'),
  ('44444444-4444-4444-8444-444444444444', 'unlinked@example.test', 'Test Unlinked')
) as u(id, email, name);

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select id::text, id, jsonb_build_object('sub', id::text, 'email', email), 'email', now(), now(), now()
from auth.users where email like '%@example.test';

-- "local-admin-role" stands in for a Discord role ID.
update private.app_config set value = 'local-admin-role' where key = 'admin_discord_role_id';

update public.profiles set pz_username = 'test_admin', is_linked = true, discord_roles = '["local-admin-role"]'
where id = '11111111-1111-4111-8111-111111111111';
update public.profiles set pz_username = 'test_alice', is_linked = true, pulps = 1500, bio = 'Farmer. Do not touch my cabbages.'
where id = '22222222-2222-4222-8222-222222222222';
update public.profiles set pz_username = 'test_bob', is_linked = true, pulps = 40, bio = 'Mechanic for hire.'
where id = '33333333-3333-4333-8333-333333333333';

insert into public.seasons (id, name, start_at, end_at, is_active) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'Test Season', now() - interval '7 days', now() + interval '60 days', true);

-- Same shape as the files StatsCollector writes. See docs/file-protocol.md.
insert into public.player_stats (username, data) values
  ('test_alice', '{"username": "test_alice", "hours_survived": 10, "kills": {"zombies": 20, "bandits": 0, "survivors": 0},
    "economy": {"earned": 100}, "character": {"name": "Alice Example", "profession": "Farmer"},
    "faction": {"name": "Test Farmers", "tag": "FARM", "isOwner": true}}'),
  ('test_bob', '{"username": "test_bob", "hours_survived": 5, "kills": {"zombies": 10, "bandits": 0, "survivors": 0},
    "economy": {"earned": 20}, "character": {"name": "Bob Example", "profession": "Mechanic"},
    "faction": {"name": "Test Farmers", "tag": "FARM", "isOwner": false}}');

insert into public.pz_items (item_id, display_name, item_type, weight) values
  ('Base.Axe', 'Axe', 'Weapon', 3), ('Base.Crisps', 'Chips', 'Food', 0.2);

insert into public.pineapple_passes (id, season_id, status, end_at) values
  ('bbbbbbbb-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'published', now() + interval '60 days');
insert into public.pineapple_pass_levels
  (id, pass_id, level, track_type, xp_required, reward_category, reward_type, reward_data, pz_item_id) values
  ('cccccccc-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000001', 1, 'FREE', 10, 'IN_GAME', 'ITEM', '{"item_id": "Base.Crisps", "count": 2}', 'Base.Crisps'),
  ('cccccccc-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000001', 2, 'FREE', 50, 'IN_GAME', 'MONEY', '{"amount": 250}', null),
  ('cccccccc-0000-4000-8000-000000000003', 'bbbbbbbb-0000-4000-8000-000000000001', 1, 'PREMIUM', 10, 'IN_GAME', 'ITEM', '{"item_id": "Base.Axe", "count": 1}', 'Base.Axe');
insert into public.pineapple_pass_xp_matrix (pass_id, stat_path_notation, stat_jsonpath, xp_per_unit) values
  ('bbbbbbbb-0000-4000-8000-000000000001', 'kills.zombies', '$.kills.zombies', 1);

insert into public.pineapple_pass_weekly_challenges (title, description, stat_path_notation, stat_requirement, xp_reward) values
  ('Test: Exterminator', 'Kill 50 zombies.', 'kills.zombies', 50, 100),
  ('Test: Staying alive', 'Survive 24 hours.', 'hours_survived', 24, 100),
  ('Test: Side hustle', 'Earn 500 credits.', 'economy.earned', 500, 100);
select private.rotate_weekly_challenges();

-- A later sync from the game. This fires the leaderboard, pass XP and challenge triggers.
update public.player_stats set data = jsonb_set(jsonb_set(data, '{kills,zombies}', '80'), '{hours_survived}', '30')
where username = 'test_alice';
update public.player_stats set data = jsonb_set(jsonb_set(data, '{kills,zombies}', '35'), '{hours_survived}', '12')
where username = 'test_bob';

insert into public.marketplace_items (id, type, name, description, asset_url, price_pulps, is_marketable) values
  ('dddddddd-0000-4000-8000-000000000001', 'avatar_border', 'Test Border', 'A placeholder border.', '/potdlogo.webp', 500, true),
  ('dddddddd-0000-4000-8000-000000000002', 'avatar_border', 'Pass Border', 'Pass reward, not for sale.', '/potdlogo.webp', 0, false);

insert into public.tebex_milestone_levels (name, threshold_amount, rank_color) values
  ('Supporter', 500, '#38bdf8'), ('Champion', 2000, '#facc15');
insert into public.tebex_milestone_rewards (level_id, command_type, command_data)
select id, 'ROLE', name from public.tebex_milestone_levels;
insert into public.tebex_package_mappings (package_id, package_name, command_type, command_data) values
  (1001, 'Test Package', 'ITEM', 'Base.Axe,1');

insert into public.posts (author_id, content) values
  ('22222222-2222-4222-8222-222222222222', '<p>First harvest of the season is in.</p>'),
  ('33333333-3333-4333-8333-333333333333', '<p>Anyone selling a working van?</p>');
