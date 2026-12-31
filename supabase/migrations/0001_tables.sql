-- Tables for the POTD web framework (Project Zomboid Build 41).
-- Row level security is enabled in 0003_security.sql.

create schema if not exists private;

-- One-row-per-setting config that the API can never read or write directly.
create table private.app_config (
  key text primary key,
  value text not null default ''
);

-- Discord role ID that grants admin access. Blank means nobody is an admin.
insert into private.app_config (key, value) values ('admin_discord_role_id', '');

-- Failed account-linking attempts, used to rate-limit guessing.
create table private.link_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  attempted_at timestamptz not null default now()
);
create index link_attempts_user_idx on private.link_attempts (user_id, attempted_at);

-- ---------------------------------------------------------------------------
-- 1. Core identity and game-sync tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text,
  pz_username text unique,
  is_linked boolean default false,
  avatar_url text,
  bio text,
  discord_roles jsonb default '[]'::jsonb,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null,
  cover_url text,
  socials jsonb default '{}'::jsonb,
  pronouns text,
  pulps integer default 0
);

create table public.pending_links (
  username text primary key,
  link_code text not null,
  created_at timestamptz default now() not null
);

create table public.player_stats (
  username text primary key,
  data jsonb default '{}'::jsonb,
  updated_at timestamptz default now() not null
);

create table public.pz_items (
  item_id text primary key,
  display_name text,
  icon_url text,
  item_type text,
  weight numeric,
  categories text[] default '{}',
  extra_data jsonb default '{}'::jsonb,
  updated_at timestamptz default now()
);

create table public.item_processing_queue (
  id uuid primary key default gen_random_uuid(),
  item_id text not null,
  status text not null default 'PENDING'
    check (status in ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED')),
  error text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);

create table public.workshop_tracks (
  id uuid primary key default gen_random_uuid(),
  mod_id text not null unique,
  mod_name text,
  mod_image text,
  last_updated bigint not null default 0,
  channel_id text not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2. System, leaderboard, community, and social tables
-- ---------------------------------------------------------------------------

create table public.system_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  description text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  updated_by uuid references auth.users(id)
);

create table public.seasons (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  logo_url text,
  start_at timestamptz not null default now(),
  end_at timestamptz,
  is_active boolean default false,
  rewards jsonb default '{}'::jsonb
);

create table public.season_snapshots (
  season_id uuid not null references public.seasons(id) on delete cascade,
  username text not null references public.player_stats(username) on delete cascade,
  start_stats jsonb not null default '{}'::jsonb,
  end_stats jsonb not null default '{}'::jsonb,
  primary key (season_id, username)
);

create table public.leaderboard_snapshots (
  username text primary key,
  rank integer not null,
  score numeric not null,
  updated_at timestamptz default now()
);

create table public.leaderboard_blacklist (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  reason text,
  created_by uuid references auth.users(id),
  created_at timestamptz default now()
);

create table public.factions (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  tag text,
  owner_id uuid references public.profiles(id),
  moderator_ids uuid[] default '{}',
  image_url text,
  cover_url text,
  is_active boolean default true,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  image_url text,
  images text[] default '{}',
  type text default 'post',
  data jsonb default '{}'::jsonb,
  shared_post_id uuid references public.posts(id) on delete set null,
  faction_id uuid references public.factions(id),
  is_official_faction_post boolean default false,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

create table public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reaction_type varchar(20) not null default 'like',
  created_at timestamptz default now() not null,
  primary key (post_id, user_id)
);

create table public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  parent_id uuid references public.post_comments(id) on delete cascade,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

create table public.comment_likes (
  comment_id uuid not null references public.post_comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz default now() not null,
  primary key (comment_id, user_id)
);

create table public.post_views (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  viewed_at timestamptz default now() not null,
  primary key (post_id, user_id)
);

create table public.graveyard (
  id uuid primary key default gen_random_uuid(),
  pz_username text not null,
  died_at timestamptz default now() not null,
  stats jsonb not null default '{}'::jsonb,
  hours_survived double precision,
  zombie_kills integer
);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content text not null,
  is_active boolean default true,
  repeatable boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.showcase_slides (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  image_url text not null,
  order_index integer default 0,
  created_at timestamptz default now() not null
);

create table public.system_dialogs (
  key text primary key,
  title text not null,
  content text not null,
  updated_at timestamptz default now()
);

create table public.ping_preferences (
  visitor_hash text primary key,
  chosen_node text not null,
  isp text not null,
  location text not null,
  created_at timestamptz default now() not null
);

-- ---------------------------------------------------------------------------
-- 3. Marketplace tables
-- ---------------------------------------------------------------------------

create table public.marketplace_items (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  name text not null,
  description text,
  asset_url text not null,
  price_pulps integer not null default 0,
  is_premium boolean default false,
  is_archived boolean default false,
  is_marketable boolean not null default true,
  metadata jsonb default '{}'::jsonb,
  colors text[] default '{}',
  purchase_count integer default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.marketplace_themes (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  icon text not null,
  created_at timestamptz default now()
);

create table public.marketplace_item_themes (
  item_id uuid not null references public.marketplace_items(id) on delete cascade,
  theme_id uuid not null references public.marketplace_themes(id) on delete cascade,
  primary key (item_id, theme_id)
);

create table public.marketplace_bundle_contents (
  bundle_id uuid not null references public.marketplace_items(id) on delete cascade,
  item_id uuid not null references public.marketplace_items(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (bundle_id, item_id)
);

create table public.marketplace_collections (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  banner_url text,
  is_visible boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.marketplace_collection_items (
  collection_id uuid not null references public.marketplace_collections(id) on delete cascade,
  item_id uuid not null references public.marketplace_items(id) on delete cascade,
  sort_order integer default 0,
  created_at timestamptz default now(),
  primary key (collection_id, item_id)
);

create table public.user_inventory (
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id uuid not null references public.marketplace_items(id) on delete cascade,
  acquired_at timestamptz default now(),
  metadata jsonb default '{}'::jsonb,
  primary key (user_id, item_id)
);

create table public.marketplace_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  pz_username text not null,
  item_id uuid not null references public.marketplace_items(id),
  price integer not null,
  item_type text not null,
  status text default 'PENDING' check (status in ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED')),
  error text,
  created_at timestamptz default now(),
  processed_at timestamptz
);

-- ---------------------------------------------------------------------------
-- 4. Tebex tables
-- ---------------------------------------------------------------------------

create table public.tebex_package_mappings (
  id bigint generated by default as identity primary key,
  package_id integer not null,
  package_name text,
  command_type text not null,
  command_data text not null,
  perks_list text[] default '{}',
  custom_price numeric default 0,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null,
  rank_color text default '#ffffff'
);

create table public.tebex_purchases (
  id bigint generated by default as identity primary key,
  package_id numeric not null,
  package_name text,
  username text not null,
  transaction_id text,
  price_paid numeric default 0,
  currency text default 'USD',
  created_at timestamptz default now()
);

create index idx_tebex_purchases_username on public.tebex_purchases (username);

-- One row per completed payment. The primary key makes webhook retries harmless.
create table public.tebex_payments (
  transaction_id text primary key,
  username text not null,
  created_at timestamptz not null default now()
);

create table public.tebex_queue (
  id bigint generated by default as identity primary key,
  username text not null,
  command_type text not null,
  command_data text not null,
  processed boolean default false,
  created_at timestamptz default now() not null
);

create table public.tebex_upgrades (
  id bigint generated by default as identity primary key,
  from_package_id integer not null,
  to_package_id integer not null,
  upgrade_package_id integer not null,
  created_at timestamptz default now() not null
);

create table public.tebex_milestone_levels (
  id bigint generated by default as identity primary key,
  name text not null,
  threshold_amount numeric not null unique,
  rank_color text default '#fed405',
  image_url text,
  description text,
  perks_list text[] default '{}',
  created_at timestamptz default now() not null
);

create table public.tebex_milestone_rewards (
  id bigint generated by default as identity primary key,
  level_id bigint references public.tebex_milestone_levels(id) on delete cascade,
  command_type text not null,
  command_data text not null,
  created_at timestamptz default now() not null
);

-- ---------------------------------------------------------------------------
-- 5. Pineapple Pass and game-delivery tables
-- ---------------------------------------------------------------------------

create table public.wm_details (
  id uuid primary key default gen_random_uuid(),
  weapon_type text not null,
  rarity text not null,
  mod_index integer not null,
  modifier_name text not null,
  font_color jsonb not null,
  stats_multipliers jsonb not null,
  created_at timestamptz default now(),
  unique (weapon_type, rarity, mod_index)
);

create table public.pineapple_passes (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.seasons(id) on delete restrict,
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  end_at timestamptz
);

create table public.pineapple_pass_levels (
  id uuid primary key default gen_random_uuid(),
  pass_id uuid not null references public.pineapple_passes(id) on delete cascade,
  level integer not null,
  track_type text not null default 'FREE' check (track_type in ('FREE', 'PREMIUM')),
  xp_required integer not null,
  reward_category text not null check (reward_category in ('IN_GAME', 'WEBSITE')),
  reward_type text not null check (reward_type in ('ITEM', 'WEAPON', 'MONEY', 'ROLE', 'PROFILE_BANNER', 'AVATAR_BORDER')),
  reward_data jsonb not null default '{}'::jsonb,
  pz_item_id text references public.pz_items(item_id) on delete set null,
  wm_detail_id uuid references public.wm_details(id) on delete set null,
  created_at timestamptz default now(),
  unique (pass_id, level, track_type)
);

create table public.pineapple_pass_xp_matrix (
  id uuid primary key default gen_random_uuid(),
  pass_id uuid not null references public.pineapple_passes(id) on delete cascade,
  stat_path_notation text not null,
  stat_jsonpath text not null,
  xp_per_unit integer not null default 1,
  created_at timestamptz default now()
);

create table public.pineapple_pass_user_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  pass_id uuid not null references public.pineapple_passes(id) on delete cascade,
  has_premium boolean not null default false,
  total_xp integer not null default 0,
  current_level integer not null default 0,
  updated_at timestamptz default now(),
  unique (user_id, pass_id)
);

create table public.pineapple_pass_rewards_claimed (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  pass_id uuid not null references public.pineapple_passes(id) on delete cascade,
  level_id uuid not null references public.pineapple_pass_levels(id) on delete cascade,
  claimed_at timestamptz default now(),
  unique (user_id, level_id)
);

create table public.pineapple_pass_weekly_challenges (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  stat_path_notation text not null,
  stat_requirement integer not null,
  xp_reward integer not null,
  reset_on_death boolean not null default false,
  created_at timestamptz default now()
);

create table public.pineapple_pass_active_challenges (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid references public.pineapple_pass_weekly_challenges(id) on delete cascade,
  week_start_at timestamptz not null,
  week_end_at timestamptz not null,
  created_at timestamptz default now()
);

create table public.pineapple_pass_user_challenge_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  active_challenge_id uuid not null references public.pineapple_pass_active_challenges(id) on delete cascade,
  current_progress numeric not null default 0,
  is_completed boolean not null default false,
  completed_at timestamptz,
  updated_at timestamptz default now(),
  primary key (user_id, active_challenge_id)
);

create table public.item_delivery_queue (
  id uuid primary key default gen_random_uuid(),
  pz_username text not null,
  item_id text not null,
  item_count integer default 1,
  status text default 'PENDING'
    check (status in ('PENDING', 'VALIDATING', 'VALIDATED', 'COMPLETED', 'FAILED')),
  error text,
  user_id uuid references auth.users(id),
  pass_id uuid references public.pineapple_passes(id) on delete set null,
  level_id uuid references public.pineapple_pass_levels(id) on delete set null,
  tebex_command_type text,
  tebex_command_data text,
  source text,
  created_at timestamptz default now(),
  processed_at timestamptz
);

alter table public.profiles add column equipped_border_id uuid references public.marketplace_items(id) on delete set null;
alter table public.profiles add column equipped_banner_id uuid references public.marketplace_items(id) on delete set null;

-- ---------------------------------------------------------------------------
-- 6. Indexes
-- ---------------------------------------------------------------------------

create index idx_pineapple_levels_pz_item_id on public.pineapple_pass_levels (pz_item_id);
create index idx_pineapple_levels_wm_detail_id on public.pineapple_pass_levels (wm_detail_id);
create index idx_item_processing_queue_status on public.item_processing_queue (status);
create index idx_item_delivery_queue_status on public.item_delivery_queue (status);
create index idx_posts_author_id on public.posts (author_id);
create index idx_posts_created_at on public.posts (created_at desc);
create index posts_faction_id_idx on public.posts (faction_id);
create index factions_tag_idx on public.factions (tag);
create index factions_owner_idx on public.factions (owner_id);

-- Only one season can be active and only one pass published at a time.
create unique index one_active_season_idx on public.seasons (is_active) where is_active;
create unique index single_published_pass_idx on public.pineapple_passes (status) where status = 'published';

-- These stop double clicks and parallel requests from queueing the same thing twice.
create unique index one_pending_lookup_per_item_idx
  on public.item_processing_queue (item_id) where status = 'PENDING';
create unique index one_pending_purchase_idx
  on public.marketplace_transactions (user_id, item_id) where status in ('PENDING', 'PROCESSING');
create unique index one_open_delivery_per_level_idx
  on public.item_delivery_queue (user_id, level_id)
  where level_id is not null and status in ('PENDING', 'VALIDATING', 'VALIDATED');
