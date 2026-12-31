-- Rows the site needs before anyone signs up.

-- Author of automatic posts (season news, rank changes). It has no password and no
-- login method, so nobody can sign in as it.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new
) values (
  '00000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'system@example.invalid', '',
  '{}'::jsonb, '{"full_name": "System"}'::jsonb, now(), now(), '', '', '', ''
) on conflict (id) do nothing;

update public.profiles
set username = 'System', pz_username = 'System'
where id = '00000000-0000-0000-0000-000000000000';

insert into public.system_settings (key, value, description) values
  ('leaderboard_weights',
   '{"zombie_kills": 5, "bandit_kills": 10, "survival_hours": 1, "economy": 0.5}',
   'Points per unit on the overall leaderboard'),
  ('monthly_goal_target', '{"amount": 50000}', 'Monthly community goal, in the store currency')
on conflict (key) do nothing;
