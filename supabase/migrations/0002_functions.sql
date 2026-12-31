-- Functions and triggers.
--
-- Rules used in this file:
--   * Every function pins search_path.
--   * Functions in the "private" schema are never reachable through the API.
--   * 0003_security.sql revokes EXECUTE on everything, then grants it function by function.

-- ---------------------------------------------------------------------------
-- Configuration and admin check
-- ---------------------------------------------------------------------------

-- Single source of truth for "who is an admin". The website asks these same functions.
create function public.get_admin_role_id()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select nullif(trim(value), '') from private.app_config where key = 'admin_discord_role_id';
$$;

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select p.discord_roles ? public.get_admin_role_id()
    from public.profiles p
    where p.id = auth.uid()
  ), false);
$$;

-- Raises unless the caller is an admin or the service role.
create function private.assert_admin()
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if public.is_admin() or auth.role() = 'service_role' then
    return;
  end if;
  raise exception 'Admin access required' using errcode = '42501';
end;
$$;

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------

create function public.slugify(value text)
returns text
language plpgsql
immutable
set search_path = public
as $$
begin
  return lower(regexp_replace(value, '[^a-zA-Z0-9]+', '-', 'g'));
end;
$$;

create function public.handle_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

create function private.create_system_post(
    p_type text,
    p_content text,
    p_data jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
    sys_id uuid := '00000000-0000-0000-0000-000000000000';
begin
    insert into public.posts (author_id, type, content, data)
    values (sys_id, p_type, p_content, p_data);
end;
$$;

-- ---------------------------------------------------------------------------
-- Accounts
-- ---------------------------------------------------------------------------

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username, avatar_url, discord_roles)
  values (
    new.id,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'avatar_url',
    '[]'::jsonb
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Users may edit their own profile row, but not the columns that carry trust.
-- current_user is the API role for direct edits, and the function owner inside
-- SECURITY DEFINER functions such as equip_item, which may change them.
create function public.guard_profile_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('anon', 'authenticated') and (
    new.username is distinct from old.username
    or new.pz_username is distinct from old.pz_username
    or new.is_linked is distinct from old.is_linked
    or new.discord_roles is distinct from old.discord_roles
    or new.pulps is distinct from old.pulps
    or new.equipped_border_id is distinct from old.equipped_border_id
    or new.equipped_banner_id is distinct from old.equipped_banner_id
  ) then
    raise exception 'You cannot change this profile field directly.' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Turns an in-game link code into a linked profile. Service role only: the website
-- calls it with the ID of the signed-in user. Codes are single use and expire after
-- 15 minutes. A user gets 10 failed attempts per 15 minutes.
create function public.claim_link_code(p_user_id uuid, p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_username text;
begin
  -- Serialise attempts per user so parallel guesses cannot slip past the limit.
  perform pg_advisory_xact_lock(hashtextextended('link:' || p_user_id::text, 0));

  delete from private.link_attempts where attempted_at < now() - interval '15 minutes';
  if (select count(*) from private.link_attempts where user_id = p_user_id) >= 10 then
    return jsonb_build_object('success', false, 'error', 'RATE_LIMITED');
  end if;

  delete from public.pending_links
  where username = (
    select username from public.pending_links
    where link_code = trim(p_code) and created_at > now() - interval '15 minutes'
    order by created_at desc
    limit 1
    for update
  )
  returning username into v_username;

  if v_username is null then
    insert into private.link_attempts (user_id) values (p_user_id);
    return jsonb_build_object('success', false, 'error', 'INVALID_CODE');
  end if;

  begin
    insert into public.profiles (id, username, avatar_url, pz_username, is_linked)
    select u.id, u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'avatar_url', v_username, true
    from auth.users u
    where u.id = p_user_id
    on conflict (id) do update
      set pz_username = excluded.pz_username, is_linked = true, updated_at = now();
  exception when unique_violation then
    return jsonb_build_object('success', false, 'error', 'ALREADY_LINKED');
  end;

  return jsonb_build_object('success', true, 'username', v_username);
end;
$$;

-- ---------------------------------------------------------------------------
-- System settings
-- ---------------------------------------------------------------------------

create function public.upsert_system_setting(setting_key text, setting_value jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform private.assert_admin();
  insert into public.system_settings (key, value, updated_at, updated_by)
  values (setting_key, setting_value, now(), auth.uid())
  on conflict (key) do update
    set value = excluded.value, updated_at = now(), updated_by = excluded.updated_by;
end;
$$;

-- ---------------------------------------------------------------------------
-- Leaderboard queries
-- ---------------------------------------------------------------------------

create function public.get_leaderboard(season_id_param uuid DEFAULT NULL::uuid, limit_count integer DEFAULT 50, offset_count integer DEFAULT 0)
returns TABLE(username text, character_name text, points numeric, kills_zombies integer, kills_bandits integer, kills_survivors integer, hours_survived numeric, economy_earned numeric, avatar_url text, faction_name text, faction_tag text, banner_url text, banner_metadata jsonb, border_url text, border_metadata jsonb)
language plpgsql
set search_path = public
as $$
declare
    weights jsonb;
    w_zombie numeric;
    w_bandit numeric;
    w_survival numeric;
    w_economy numeric;

    empty_stats jsonb := '{"kills":{"zombies":0,"bandits":0,"survivors":0},"economy":{"earned":0},"hours_survived":0}'::jsonb;
begin
    -- 1. Fetch Weights
    select value into weights from public.system_settings where key = 'leaderboard_weights';

    w_zombie := COALESCE((weights->>'zombie_kills')::numeric, 5);
    w_bandit := COALESCE((weights->>'bandit_kills')::numeric, 10);
    w_survival := COALESCE((weights->>'survival_hours')::numeric, 1);
    w_economy := COALESCE((weights->>'economy')::numeric, 0.5);

    -- 2. Return Query
    return query
    with season_info as (
        select is_active, start_at from public.seasons where id = season_id_param
    )
    select
        ps.username,
        coalesce(ps.data->'character'->>'name', 'Unknown'),

        -- Calculated Points
        (
            (greatest(0, coalesce((target_stats.data->'kills'->>'zombies')::int, 0) - coalesce((base_stats.data->'kills'->>'zombies')::int, 0)) * w_zombie) +
            (greatest(0, coalesce((target_stats.data->'kills'->>'bandits')::int, 0) - coalesce((base_stats.data->'kills'->>'bandits')::int, 0)) * w_bandit) +
            (greatest(0, coalesce((target_stats.data->>'hours_survived')::numeric, 0) - coalesce((base_stats.data->>'hours_survived')::numeric, 0)) * w_survival) +
            (greatest(0, coalesce((target_stats.data->'economy'->>'earned')::numeric, 0) - coalesce((base_stats.data->'economy'->>'earned')::numeric, 0)) * w_economy)
        )::numeric as calculated_points,

        -- Raw Stats (Diff)
        (greatest(0, coalesce((target_stats.data->'kills'->>'zombies')::int, 0) - coalesce((base_stats.data->'kills'->>'zombies')::int, 0)))::int,
        (greatest(0, coalesce((target_stats.data->'kills'->>'bandits')::int, 0) - coalesce((base_stats.data->'kills'->>'bandits')::int, 0)))::int,
        (greatest(0, coalesce((target_stats.data->'kills'->>'survivors')::int, 0) - coalesce((base_stats.data->'kills'->>'survivors')::int, 0)))::int,
        (greatest(0, coalesce((target_stats.data->>'hours_survived')::numeric, 0) - coalesce((base_stats.data->>'hours_survived')::numeric, 0)))::numeric,
        (greatest(0, coalesce((target_stats.data->'economy'->>'earned')::numeric, 0) - coalesce((base_stats.data->'economy'->>'earned')::numeric, 0)))::numeric,
        p.avatar_url,
        (target_stats.data->'faction'->>'name')::text,
        (target_stats.data->'faction'->>'tag')::text,

        -- Banner Data
        b.asset_url as banner_url,
        b.metadata as banner_metadata,

        -- Border Data
        bd.asset_url as border_url,
        bd.metadata as border_metadata

    from public.player_stats ps
    left join public.profiles p on p.pz_username = ps.username
    left join public.marketplace_items b on b.id = p.equipped_banner_id -- JOIN BANNER
    left join public.marketplace_items bd on bd.id = p.equipped_border_id -- JOIN BORDER
    left join public.season_snapshots ss on ss.season_id = season_id_param and ss.username = ps.username
    left join season_info si on true
    cross join lateral (
        select
            -- Target Data: Active Season/AllTime = Live Stats; Ended Season = End Snapshot
            case
                when season_id_param is null then ps.data -- All Time
                when si.is_active is true then ps.data -- Active Season
                else coalesce(ss.end_stats, ss.start_stats, empty_stats) -- Past Season (Safe fallback)
            end as data
    ) target_stats
    cross join lateral (
        select
            -- Base Data: Season = Start Snapshot; All Time = Zero
            case
                when season_id_param is not null then coalesce(ss.start_stats, empty_stats)
                else empty_stats
            end as data
    ) base_stats

    where
        -- Past seasons: snapshot players only. Active season: everyone, since new players have no snapshot yet.
        ((season_id_param is null) or
        (ss.username is not null) or
        (si.is_active is true))
        and (season_id_param is null or ps.updated_at >= si.start_at)
        and not exists (select 1 from public.leaderboard_blacklist bl where bl.username = ps.username)

    order by calculated_points desc
    limit limit_count
    offset offset_count;
end;
$$;

create function public.get_leaderboard_count(season_id_param uuid DEFAULT NULL::uuid, category_param text DEFAULT 'overall'::text)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
    season_start timestamptz;
    is_active boolean;
    val_count bigint;
begin
    -- 1. Get Season Info
    if season_id_param is not null then
        select start_at, seasons.is_active into season_start, is_active
        from public.seasons where id = season_id_param;
    end if;

    -- 2. Overall Category
    if category_param = 'overall' then
        select count(*) into val_count
        from public.player_stats ps
        left join public.season_snapshots ss on ss.season_id = season_id_param and ss.username = ps.username
        where
            -- Blacklist check
            not exists (select 1 from public.leaderboard_blacklist bl where bl.username = ps.username)
            -- Season Logic
            and (
                 (season_id_param is null) -- All Time
                 or (is_active is true) -- Active Season (include all)
                 or (ss.username is not null) -- Past Season (snapshot exists)
            )
            -- Date Filter
            and (season_id_param is null or ps.updated_at >= season_start);

        return val_count;
    end if;

    -- 3. Factions Category
    if category_param = 'factions' then
        -- Count unique factions that qualify
        -- Note: The faction query Logic requires factions to have members.
        -- Approximating by counting distinct faction names in player_stats that meet criteria
        select count(distinct (ps.data->'faction'->>'name')) into val_count
        from public.player_stats ps
        where
             (ps.data->'faction'->>'name') is not null
             and (ps.data->'faction'->>'name') != ''
             and (ps.data->'faction'->>'name') != 'Loner'
             and not exists (select 1 from public.leaderboard_blacklist bl where bl.username = ps.username)
             and (season_id_param is null or ps.updated_at >= season_start);
         -- The faction list shows at most 50 rows, so the count is capped to match.
         if val_count > 50 then return 50; end if;
         return val_count;
    end if;

    -- 4. Earners Category
    if category_param = 'earners' then
        -- The earners list shows at most 50 rows.
        select count(*) into val_count
        from public.player_stats ps
        where
             not exists (select 1 from public.leaderboard_blacklist bl where bl.username = ps.username)
             and (season_id_param is null or ps.updated_at >= season_start);

        if val_count > 50 then return 50; end if;
        return val_count;
    end if;

    return 0;
end;
$$;

create function public.get_user_rank(target_username text, season_id_param uuid DEFAULT NULL::uuid)
returns TABLE(rank bigint, username text, character_name text, points numeric, kills_zombies integer, kills_bandits integer, kills_survivors integer, hours_survived numeric, economy_earned numeric, avatar_url text, faction_name text, faction_tag text, banner_url text, banner_metadata jsonb, border_url text, border_metadata jsonb)
language plpgsql
security definer
set search_path = public
as $$
declare
    weights jsonb;
    w_zombie numeric;
    w_bandit numeric;
    w_survival numeric;
    w_economy numeric;

    empty_stats jsonb := '{"kills":{"zombies":0,"bandits":0,"survivors":0},"economy":{"earned":0},"hours_survived":0}'::jsonb;
begin
    -- 1. Fetch Weights (Same as get_leaderboard)
    select value into weights from public.system_settings where key = 'leaderboard_weights';

    w_zombie := COALESCE((weights->>'zombie_kills')::numeric, 5);
    w_bandit := COALESCE((weights->>'bandit_kills')::numeric, 10);
    w_survival := COALESCE((weights->>'survival_hours')::numeric, 1);
    w_economy := COALESCE((weights->>'economy')::numeric, 0.5);

    -- 2. Return Query with Rank
    return query
    with season_info as (
        select is_active, start_at from public.seasons where id = season_id_param
    ),
    calculated_scores as (
        select
            ps.username,
            coalesce(ps.data->'character'->>'name', 'Unknown') as character_name,
            -- Calculate Raw Stats (Target - Base)
            (
                (target_stats.data->'kills'->>'zombies')::int -
                COALESCE((base_stats.data->'kills'->>'zombies')::int, 0)
            ) as diff_zombies,
            (
                (target_stats.data->'kills'->>'bandits')::int -
                COALESCE((base_stats.data->'kills'->>'bandits')::int, 0)
            ) as diff_bandits,
            (
                (target_stats.data->'kills'->>'survivors')::int -
                COALESCE((base_stats.data->'kills'->>'survivors')::int, 0)
            ) as diff_survivors,
            (
                (target_stats.data->>'hours_survived')::numeric -
                COALESCE((base_stats.data->>'hours_survived')::numeric, 0)
            ) as diff_hours,
            (
                (target_stats.data->'economy'->>'earned')::numeric -
                COALESCE((base_stats.data->'economy'->>'earned')::numeric, 0)
            ) as diff_economy,
            (target_stats.data->'faction'->>'name')::text as faction_name,
            (target_stats.data->'faction'->>'tag')::text as faction_tag
        from public.player_stats ps
        left join public.season_snapshots ss on ss.season_id = season_id_param and ss.username = ps.username
        left join season_info si on true
        cross join lateral (
             select
                case
                    when season_id_param is null then ps.data
                    when si.is_active is true then ps.data
                    else coalesce(ss.end_stats, ss.start_stats, empty_stats)
                end as data
        ) target_stats
        cross join lateral (
            select
                case
                    when season_id_param is not null then coalesce(ss.start_stats, empty_stats)
                    else empty_stats
                end as data
        ) base_stats
        where
             ((season_id_param is null) or
             (ss.username is not null) or
             (si.is_active is true))
             and (season_id_param is null or ps.updated_at >= si.start_at)
             and not exists (select 1 from public.leaderboard_blacklist bl where bl.username = ps.username)
    ),
    scored_players as (
        select
            *,
            (
                (GREATEST(0, diff_zombies) * w_zombie) +
                (GREATEST(0, diff_bandits) * w_bandit) +
                (GREATEST(0, diff_hours) * w_survival) +
                (GREATEST(0, diff_economy) * w_economy)
            ) as calculated_points
        from calculated_scores
    ),
    ranked_players as (
        select
            RANK() OVER (ORDER BY calculated_points DESC) as rank_num,
            sp.username as u_name,
            sp.character_name as c_name,
            sp.calculated_points,
            GREATEST(0, sp.diff_zombies) as d_zombies,
            GREATEST(0, sp.diff_bandits) as d_bandits,
            GREATEST(0, sp.diff_survivors) as d_survivors,
            GREATEST(0, sp.diff_hours) as d_hours,
            GREATEST(0, sp.diff_economy) as d_economy,
            sp.faction_name as f_name,
            sp.faction_tag as f_tag
        from scored_players sp
    )
    select
        rank_num::bigint,
        u_name,
        c_name,
        calculated_points,
        d_zombies,
        d_bandits,
        d_survivors,
        d_hours,
        d_economy,
        p.avatar_url,
        f_name,
        f_tag,
        b.asset_url as banner_url,
        b.metadata as banner_metadata,
        bd.asset_url as border_url,
        bd.metadata as border_metadata
    from ranked_players rp
    left join public.profiles p on p.pz_username = rp.u_name
    left join public.marketplace_items b on b.id = p.equipped_banner_id -- JOIN BANNER
    left join public.marketplace_items bd on bd.id = p.equipped_border_id -- JOIN BORDER
    where rp.u_name = target_username;
end;
$$;

create function public.get_top_earners(season_id_param uuid DEFAULT NULL::uuid, limit_count integer DEFAULT 50)
returns TABLE(rank bigint, username text, character_name text, avatar_url text, faction_name text, faction_tag text, kills_zombies integer, kills_bandits integer, hours_survived numeric, total_earned numeric)
language plpgsql
security definer
set search_path = public
as $$
declare
    empty_stats jsonb := '{"kills":{"zombies":0,"bandits":0,"survivors":0},"economy":{"earned":0},"hours_survived":0}'::jsonb;
begin
    return query
    with season_info as (
        select is_active, start_at from public.seasons where id = season_id_param
    ),
    calculated_data as (
        select
            ps.username,
            coalesce(ps.data->'character'->>'name', 'Unknown') as c_name,
            p.avatar_url,
            (ps.data->'faction'->>'name')::text as f_name,
            (ps.data->'faction'->>'tag')::text as f_tag,
            (greatest(0, coalesce((target_stats.data->'kills'->>'zombies')::int, 0) - coalesce((base_stats.data->'kills'->>'zombies')::int, 0))) as d_zombies,
            (greatest(0, coalesce((target_stats.data->'kills'->>'bandits')::int, 0) - coalesce((base_stats.data->'kills'->>'bandits')::int, 0))) as d_bandits,
            (greatest(0, coalesce((target_stats.data->>'hours_survived')::numeric, 0) - coalesce((base_stats.data->>'hours_survived')::numeric, 0))) as d_hours,
            (greatest(0, coalesce((target_stats.data->'economy'->>'earned')::numeric, 0) - coalesce((base_stats.data->'economy'->>'earned')::numeric, 0))) as d_earned

        from public.player_stats ps
        left join public.profiles p on p.pz_username = ps.username
        left join public.season_snapshots ss on ss.season_id = season_id_param and ss.username = ps.username
        left join season_info si on true
        cross join lateral (
            select
                case
                    when season_id_param is null then ps.data
                    when si.is_active is true then ps.data
                    else coalesce(ss.end_stats, ss.start_stats, empty_stats)
                end as data
        ) target_stats
        cross join lateral (
            select
                case
                    when season_id_param is not null then coalesce(ss.start_stats, empty_stats)
                    else empty_stats
                end as data
        ) base_stats
        where
            ((season_id_param is null) or
            (ss.username is not null) or
            (si.is_active is true))
            and (season_id_param is null or ps.updated_at >= si.start_at)
            and not exists (select 1 from public.leaderboard_blacklist bl where bl.username = ps.username)
    )
    select
        RANK() OVER (ORDER BY d_earned DESC) as rank_num, -- Alias
        cd.username,
        cd.c_name,
        cd.avatar_url,
        cd.f_name,
        cd.f_tag,
        cd.d_zombies::int,
        cd.d_bandits::int,
        cd.d_hours::numeric,
        cd.d_earned::numeric
    from calculated_data cd
    order by d_earned desc
    limit limit_count;
end;
$$;

create function public.get_user_earner_rank(target_username text, season_id_param uuid DEFAULT NULL::uuid)
returns TABLE(rank bigint, username text, character_name text, avatar_url text, faction_name text, faction_tag text, kills_zombies integer, kills_bandits integer, hours_survived numeric, total_earned numeric)
language plpgsql
security definer
set search_path = public
as $$
declare
    empty_stats jsonb := '{"kills":{"zombies":0,"bandits":0,"survivors":0},"economy":{"earned":0},"hours_survived":0}'::jsonb;
begin
    return query
    with season_info as (
        select is_active, start_at from public.seasons where id = season_id_param
    ),
    calculated_data as (
        select
            ps.username,
            coalesce(ps.data->'character'->>'name', 'Unknown') as c_name,
            p.avatar_url,
            (ps.data->'faction'->>'name')::text as f_name,
            (ps.data->'faction'->>'tag')::text as f_tag,
            (greatest(0, coalesce((target_stats.data->'kills'->>'zombies')::int, 0) - coalesce((base_stats.data->'kills'->>'zombies')::int, 0))) as d_zombies,
            (greatest(0, coalesce((target_stats.data->'kills'->>'bandits')::int, 0) - coalesce((base_stats.data->'kills'->>'bandits')::int, 0))) as d_bandits,
            (greatest(0, coalesce((target_stats.data->>'hours_survived')::numeric, 0) - coalesce((base_stats.data->>'hours_survived')::numeric, 0))) as d_hours,
            (greatest(0, coalesce((target_stats.data->'economy'->>'earned')::numeric, 0) - coalesce((base_stats.data->'economy'->>'earned')::numeric, 0))) as d_earned
        from public.player_stats ps
        left join public.profiles p on p.pz_username = ps.username
        left join public.season_snapshots ss on ss.season_id = season_id_param and ss.username = ps.username
        left join season_info si on true
        cross join lateral (
             select
                case
                    when season_id_param is null then ps.data
                    when si.is_active is true then ps.data
                    else coalesce(ss.end_stats, ss.start_stats, empty_stats)
                end as data
        ) target_stats
        cross join lateral (
            select
                case
                    when season_id_param is not null then coalesce(ss.start_stats, empty_stats)
                    else empty_stats
                end as data
        ) base_stats
        where
             ((season_id_param is null) or
             (ss.username is not null) or
             (si.is_active is true))
             and (season_id_param is null or ps.updated_at >= si.start_at)
             and not exists (select 1 from public.leaderboard_blacklist bl where bl.username = ps.username)
    ),
    ranked_earners as (
        select
            RANK() OVER (ORDER BY d_earned DESC) as rank_num, -- Alias
            *
        from calculated_data
    )
    select
        rank_num::bigint,
        cd.username, cd.c_name, cd.avatar_url, cd.f_name, cd.f_tag,
        cd.d_zombies::int, cd.d_bandits::int, cd.d_hours::numeric, cd.d_earned::numeric
    from ranked_earners cd
    where cd.username = target_username;
end;
$$;

create function public.get_top_factions(season_id_param uuid DEFAULT NULL::uuid, limit_count integer DEFAULT 50)
returns TABLE(rank bigint, faction_name text, faction_tag text, member_count bigint, total_zombie_kills bigint, total_bandit_kills bigint, total_survival_hours numeric, total_economy_earned numeric, total_score numeric, members_json jsonb, faction_image_url text)
language plpgsql
security definer
set search_path = public
as $$
declare
    weights jsonb;
    w_zombie numeric;
    w_bandit numeric;
    w_survival numeric;
    w_economy numeric;
    empty_stats jsonb := '{"kills":{"zombies":0,"bandits":0,"survivors":0},"economy":{"earned":0},"hours_survived":0}'::jsonb;
begin
    -- Fetch Weights
    select value into weights from public.system_settings where key = 'leaderboard_weights';

    w_zombie := COALESCE((weights->>'zombie_kills')::numeric, 5);
    w_bandit := COALESCE((weights->>'bandit_kills')::numeric, 10);
    w_survival := COALESCE((weights->>'survival_hours')::numeric, 1);
    w_economy := COALESCE((weights->>'economy')::numeric, 0.5);

    return query
    with season_info as (
        select is_active, start_at from public.seasons where id = season_id_param
    ),
    raw_data as (
        select
            ps.username,
            coalesce(ps.data->'character'->>'name', 'Unknown') as c_name,
            p.avatar_url,
            (ps.data->'faction'->>'name')::text as f_name,
            (ps.data->'faction'->>'tag')::text as f_tag,
            -- Calc Stats Diff
            (greatest(0, coalesce((target_stats.data->'kills'->>'zombies')::int, 0) - coalesce((base_stats.data->'kills'->>'zombies')::int, 0))) as d_zombies,
            (greatest(0, coalesce((target_stats.data->'kills'->>'bandits')::int, 0) - coalesce((base_stats.data->'kills'->>'bandits')::int, 0))) as d_bandits,
            (greatest(0, coalesce((target_stats.data->>'hours_survived')::numeric, 0) - coalesce((base_stats.data->>'hours_survived')::numeric, 0))) as d_hours,
            (greatest(0, coalesce((target_stats.data->'economy'->>'earned')::numeric, 0) - coalesce((base_stats.data->'economy'->>'earned')::numeric, 0))) as d_economy
        from public.player_stats ps
        left join public.profiles p on p.pz_username = ps.username
        left join public.season_snapshots ss on ss.season_id = season_id_param and ss.username = ps.username
        left join season_info si on true
        cross join lateral (
            select
                case
                    when season_id_param is null then ps.data
                    when si.is_active is true then ps.data
                    else coalesce(ss.end_stats, ss.start_stats, empty_stats)
                end as data
        ) target_stats
        cross join lateral (
            select
                case
                    when season_id_param is not null then coalesce(ss.start_stats, empty_stats)
                    else empty_stats
                end as data
        ) base_stats
        where
            ((season_id_param is null) or
            (ss.username is not null) or
            (si.is_active is true))
            and (season_id_param is null or ps.updated_at >= si.start_at)
            and not exists (select 1 from public.leaderboard_blacklist bl where bl.username = ps.username)
    ),
    scored_users as (
         select
            f_name,
            f_tag,
            username,
            c_name,
            avatar_url,
            d_zombies,
            d_bandits,
            d_hours,
            d_economy,
            (
                 (d_zombies * w_zombie) +
                 (d_bandits * w_bandit) +
                 (d_hours * w_survival) +
                 (d_economy * w_economy)
            )::numeric as u_score
        from raw_data
        where f_name is not null
          and f_name != ''
          and f_name != 'Loner'
    ),
    faction_stats as (
        select
            f_name,
            max(f_tag) as f_tag,
            count(*)::bigint as members,
            sum(d_zombies)::bigint as z_kills,
            sum(d_bandits)::bigint as b_kills,
            sum(d_hours)::numeric as total_hours,
            sum(d_economy)::numeric as total_economy,
            sum(u_score)::numeric as f_score,
            -- Aggregate members
            jsonb_agg(
                jsonb_build_object(
                    'username', username,
                    'character_name', c_name,
                    'avatar_url', avatar_url,
                    'score', u_score
                ) order by u_score desc
            ) as members_json
        from scored_users
        group by f_name
    )
    select
        RANK() OVER (ORDER BY fs.f_score DESC) as rank_num,
        fs.f_name,
        fs.f_tag,
        fs.members,
        fs.z_kills,
        fs.b_kills,
        fs.total_hours,
        fs.total_economy,
        fs.f_score,
        fs.members_json,
        f.image_url -- Join to get image
    from faction_stats fs
    left join public.factions f on f.name = fs.f_name -- Join to get image
    order by fs.f_score desc
    limit limit_count;
end;
$$;

create function public.get_user_faction_rank(target_username text, season_id_param uuid DEFAULT NULL::uuid)
returns TABLE(rank bigint, faction_name text, faction_tag text, member_count bigint, total_zombie_kills bigint, total_bandit_kills bigint, total_survival_hours numeric, total_economy_earned numeric, total_score numeric, members_json jsonb, faction_image_url text)
language plpgsql
security definer
set search_path = public
as $$
declare
    weights jsonb;
    w_zombie numeric;
    w_bandit numeric;
    w_survival numeric;
    w_economy numeric;
    empty_stats jsonb := '{"kills":{"zombies":0,"bandits":0,"survivors":0},"economy":{"earned":0},"hours_survived":0}'::jsonb;
    user_faction_name text;
begin
    -- 1. Fetch Weights
    select value into weights from public.system_settings where key = 'leaderboard_weights';
    w_zombie := COALESCE((weights->>'zombie_kills')::numeric, 5);
    w_bandit := COALESCE((weights->>'bandit_kills')::numeric, 10);
    w_survival := COALESCE((weights->>'survival_hours')::numeric, 1);
    w_economy := COALESCE((weights->>'economy')::numeric, 0.5);

    return query
    with season_info as (
        select is_active, start_at from public.seasons where id = season_id_param
    ),
    raw_data as (
        select
            ps.username,
            coalesce(ps.data->'character'->>'name', 'Unknown') as c_name,
            p.avatar_url,
            (ps.data->'faction'->>'name')::text as f_name,
            (ps.data->'faction'->>'tag')::text as f_tag,
            -- Calc Stats Diff
            (greatest(0, coalesce((target_stats.data->'kills'->>'zombies')::int, 0) - coalesce((base_stats.data->'kills'->>'zombies')::int, 0))) as d_zombies,
            (greatest(0, coalesce((target_stats.data->'kills'->>'bandits')::int, 0) - coalesce((base_stats.data->'kills'->>'bandits')::int, 0))) as d_bandits,
            (greatest(0, coalesce((target_stats.data->>'hours_survived')::numeric, 0) - coalesce((base_stats.data->>'hours_survived')::numeric, 0))) as d_hours,
            (greatest(0, coalesce((target_stats.data->'economy'->>'earned')::numeric, 0) - coalesce((base_stats.data->'economy'->>'earned')::numeric, 0))) as d_economy
        from public.player_stats ps
        left join public.profiles p on p.pz_username = ps.username
        left join public.season_snapshots ss on ss.season_id = season_id_param and ss.username = ps.username
        left join season_info si on true
        cross join lateral (
            select
                case
                    when season_id_param is null then ps.data
                    when si.is_active is true then ps.data
                    else coalesce(ss.end_stats, ss.start_stats, empty_stats)
                end as data
        ) target_stats
        cross join lateral (
            select
                case
                    when season_id_param is not null then coalesce(ss.start_stats, empty_stats)
                    else empty_stats
                end as data
        ) base_stats
        where
            ((season_id_param is null) or
            (ss.username is not null) or
            (si.is_active is true))
            and (season_id_param is null or ps.updated_at >= si.start_at)
            and not exists (select 1 from public.leaderboard_blacklist bl where bl.username = ps.username)
    ),
    scored_users as (
         select
            f_name,
            f_tag,
            username,
            c_name,
            avatar_url,
            d_zombies,
            d_bandits,
            d_hours,
            d_economy,
            (
                 (d_zombies * w_zombie) +
                 (d_bandits * w_bandit) +
                 (d_hours * w_survival) +
                 (d_economy * w_economy)
            )::numeric as u_score
        from raw_data
        where f_name is not null
          and f_name != ''
          and f_name != 'Loner'
    ),
    faction_stats as (
        select
            f_name,
            max(f_tag) as f_tag,
            count(*)::bigint as members,
            sum(d_zombies)::bigint as z_kills,
            sum(d_bandits)::bigint as b_kills,
            sum(d_hours)::numeric as total_hours,
            sum(d_economy)::numeric as total_economy,
            sum(u_score)::numeric as f_score,
            bool_or(username = target_username) as contains_target_user,
            -- Aggregate members
            jsonb_agg(
                jsonb_build_object(
                    'username', username,
                    'character_name', c_name,
                    'avatar_url', avatar_url,
                    'score', u_score
                ) order by u_score desc
            ) as members_json
        from scored_users
        group by f_name
    ),
    ranked_factions as (
        select
            RANK() OVER (ORDER BY f_score DESC) as rank_num,
            *
        from faction_stats
    )
    select
        rf.rank_num::bigint,
        rf.f_name,
        rf.f_tag,
        rf.members,
        rf.z_kills,
        rf.b_kills,
        rf.total_hours,
        rf.total_economy,
        rf.f_score,
        rf.members_json,
        f.image_url -- NEW
    from ranked_factions rf
    left join public.factions f on f.name = rf.f_name -- Join
    where rf.contains_target_user is true
    limit 1;
end;
$$;

create function public.get_global_stats()
returns TABLE(total_zombies bigint, total_bandits bigint, total_economy numeric, total_hours numeric)
language plpgsql
security definer
set search_path = public
as $$
begin
    return query
    select
        coalesce(sum(greatest(0, (data->'kills'->>'zombies')::bigint)), 0)::bigint as total_zombies,
        coalesce(sum(greatest(0, (data->'kills'->>'bandits')::bigint)), 0)::bigint as total_bandits,
        coalesce(sum(greatest(0, (data->'economy'->>'earned')::numeric)), 0)::numeric as total_economy,
        coalesce(sum(greatest(0, (data->>'hours_survived')::numeric)), 0)::numeric as total_hours
    from public.player_stats;
end;
$$;

create function public.search_players(search_query text)
returns TABLE(username text, character_name text, avatar_url text)
language plpgsql
security definer
set search_path = public
as $$
begin
    return query
    select
        p.pz_username as username,
        (ps.data->'character'->>'name')::text as character_name,
        p.avatar_url
    from public.profiles p
    left join public.player_stats ps on ps.username = p.pz_username
    where
        p.pz_username ilike '%' || search_query || '%'
        or (ps.data->'character'->>'name')::text ilike '%' || search_query || '%';
end;
$$;

create function public.on_leaderboard_update_direct()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
    active_season record;
    cur_rank int;
    cur_score numeric;

    prev_snapshot_rank int;

    post_content text;
    winner_data jsonb;
    loser_data jsonb;
begin
    -- A. Get Active Season
    select id, name, logo_url into active_season from public.seasons where is_active = true limit 1;
    if active_season.id is null then return new; end if;

    -- B. Calculate Current Rank (Weighted)
    select rank, points into cur_rank, cur_score
    from public.get_user_rank(new.username, active_season.id);

    if cur_rank is null then return new; end if;

    -- Anti-Spam: Only automate for players with significant activity (50+ points)
    if cur_score < 50 then
        return new;
    end if;

    -- C. Only Care if Top 10
    if cur_rank <= 10 then

        -- D. Check Previous Snapshot
        select rank into prev_snapshot_rank
        from public.leaderboard_snapshots
        where username = new.username;

        -- Default to 999 if no snapshot
        if prev_snapshot_rank is null then prev_snapshot_rank := 999; end if;

        -- E. If Rank Improved (Lower is better)
        if cur_rank < prev_snapshot_rank then

            -- F. Generate Post (IMMEDIATELY)

            -- Fetch Comparison Data
            -- Winner (Me)
            select to_jsonb(w.*) into winner_data from public.get_user_rank(new.username, active_season.id) w;
            -- Loser (The person I am now standing over, i.e., Rank + 1)
            -- OFFSET = Rank, because Offset 0 is Rank 1.
            select to_jsonb(l.*) into loser_data from public.get_leaderboard(active_season.id, 1, cur_rank) l;

            -- Construct Message
            if cur_rank = 1 then
                post_content := new.username || ' has taken the CROWN in ' || active_season.name || '!';
            elseif prev_snapshot_rank >= 999 then
                post_content := new.username || ' has broken into the Top 10 at rank #' || cur_rank || '!';
            elseif (prev_snapshot_rank - cur_rank) > 3 then
                post_content := new.username || ' skyrocketed from #' || prev_snapshot_rank || ' to #' || cur_rank || ' in Leaderboards!';
            else
                post_content := new.username || ' climbed to rank #' || cur_rank || '.';
            end if;

            -- Insert Post
            perform private.create_system_post(
                'leaderboard_rank_change',
                post_content,
                jsonb_build_object(
                    'surpassed_name', coalesce(loser_data->>'username', 'Rank #' || (cur_rank + 1)),
                    'surpassed_rank', cur_rank,
                    'category', 'OVERALL',
                    'old_rank', nullif(prev_snapshot_rank, 999),
                    'score', cur_score,
                    'season_name', active_season.name,
                    'season_id', active_season.id,
                    'logo_url', active_season.logo_url,
                    'winner_stats', winner_data,
                    'loser_stats', loser_data
                )
            );

            -- G. Update Winner Snapshot (Commit the new rank)
            insert into public.leaderboard_snapshots (username, rank, score, updated_at)
            values (new.username, cur_rank, cur_score, now())
            on conflict (username)
            do update set rank = excluded.rank, score = excluded.score, updated_at = now();

            -- H. Update Loser Snapshot (Force them to acknowledge they were passed)
            -- This enables "Tug of War" posts. If B is passed by A, B's snapshot drops.
            -- If B then passes A again, B's new rank < B's snapshot, triggering a new post.
            if loser_data is not null and (loser_data->>'username') is not null then
                 insert into public.leaderboard_snapshots (username, rank, score, updated_at)
                 values (
                    loser_data->>'username',
                    cur_rank + 1,
                    coalesce((loser_data->>'points')::numeric, 0),
                    now()
                 )
                 on conflict (username)
                 do update set rank = excluded.rank, score = excluded.score, updated_at = now();
            end if;

        end if;
    end if;

    return new;
exception when others then
    -- Fail safe
    raise notice 'Leaderboard Trigger Error: %', SQLERRM;
    return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Seasons
-- ---------------------------------------------------------------------------

create function private.activate_season(target_season_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
    target_start_at timestamptz;
begin
    -- Verify season exists and is inactive
    select start_at into target_start_at from public.seasons where id = target_season_id and is_active = false;

    if target_start_at is null then
        return; -- Season not found or already active
    end if;

    -- 1. Deactivate currently active season
    update public.seasons set is_active = false, end_at = now() where is_active = true;

    -- 2. Activate target season
    update public.seasons
    set is_active = true,
        start_at = coalesce(start_at, now())
    where id = target_season_id;

    -- Automation: Announce Activation
    perform private.create_system_post('leaderboard_season_started', 'A new season has begun!', jsonb_build_object('season_id', target_season_id, 'start_at', now(), 'logo_url', (select logo_url from public.seasons where id = target_season_id), 'season_name', (select name from public.seasons where id = target_season_id)));

    -- 3. Snapshot ALL current players
    insert into public.season_snapshots (season_id, username, start_stats, end_stats)
    select
        target_season_id,
        username,
        data,
        data
    from public.player_stats
    on conflict (season_id, username) do nothing; -- Safety
end;
$$;

create function private.end_season(force_end boolean DEFAULT false)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
    active_season_id uuid;
begin
    select id into active_season_id from public.seasons where is_active = true limit 1;

    if active_season_id is null then
        return; -- No active season to end
    end if;

    -- 1. Update snapshots one last time for all players in the season
    update public.season_snapshots
    set end_stats = ps.data
    from public.player_stats ps
    where public.season_snapshots.username = ps.username
    and public.season_snapshots.season_id = active_season_id;

    -- 2. Mark season as inactive
    update public.seasons
    set is_active = false,
        end_at = now()
    where id = active_season_id;

    -- Automation: Announce Ended
    perform private.create_system_post('leaderboard_season_ended', 'The season has ended. Final results are in.', jsonb_build_object('season_id', active_season_id, 'end_at', now(), 'season_name', (select name from public.seasons where id = active_season_id), 'logo_url', (select logo_url from public.seasons where id = active_season_id)));

end;
$$;

create function private.start_season(season_name text, season_logo text DEFAULT NULL::text, start_date timestamp with time zone DEFAULT now(), end_date timestamp with time zone DEFAULT NULL::timestamp with time zone, season_rewards jsonb DEFAULT '{}'::jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
    new_season_id uuid;
    is_future boolean;
begin
    -- Check if it's a future season
    is_future := start_date > now();

    if is_future then
        -- Just create the upcoming season record
        insert into public.seasons (name, logo_url, is_active, start_at, end_at, rewards)
        values (season_name, season_logo, false, start_date, end_date, season_rewards)
        returning id into new_season_id;

    else
        -- 1. Deactivate any currently active season
        update public.seasons set is_active = false, end_at = now() where is_active = true;

        -- 2. Create new active season
        insert into public.seasons (name, logo_url, is_active, start_at, end_at, rewards)
        values (season_name, season_logo, true, start_date, end_date, season_rewards)
        returning id into new_season_id;

        -- 3. Snapshot ALL current players
        insert into public.season_snapshots (season_id, username, start_stats, end_stats)
        select
            new_season_id,
            username,
            data, -- Start stats = Current stats
            data  -- End stats init as current
        from public.player_stats;
    end if;

    return new_season_id;
end;
$$;

-- API entry points. The private versions do the work; these check who is asking.
create function public.start_season(
  season_name text,
  season_logo text default null,
  start_date timestamptz default now(),
  end_date timestamptz default null,
  season_rewards jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
begin
  perform private.assert_admin();
  return private.start_season(season_name, season_logo, start_date, end_date, season_rewards);
end;
$$;

create function public.activate_season(target_season_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform private.assert_admin();
  perform private.activate_season(target_season_id);
end;
$$;

create function public.end_season(force_end boolean default false)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform private.assert_admin();
  perform private.end_season(force_end);
end;
$$;

-- Safe for anyone to call: it only applies start and end dates an admin already set.

create function public.resolve_scheduled_seasons()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
    active_season_record record;
    pending_season_id uuid;
begin
    -- 1. Check for Expired Active Season
    select * into active_season_record from public.seasons where is_active = true limit 1;

    if active_season_record.id is not null and active_season_record.end_at <= now() then
        -- Active season has ended. Identify it and close it.
        -- We just call end_season, which handles the logic for the currently active one.
        perform private.end_season(false);
    end if;

    -- 2. Find the latest season that should be active but isn't
    -- MUST NOT be a season that has already ended (end_at < now)
    select id into pending_season_id
    from public.seasons
    where is_active = false
    and start_at <= now()
    and (end_at is null or end_at > now())
    order by start_at desc
    limit 1;

    if pending_season_id is not null then
        perform private.activate_season(pending_season_id);
    end if;
end;
$$;

create function public.handle_new_player_season()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
    active_season_id uuid;
begin
    -- Check for active season
    select id into active_season_id from public.seasons where is_active = true limit 1;

    if active_season_id is not null then
        insert into public.season_snapshots (season_id, username, start_stats, end_stats)
        values (active_season_id, NEW.username, NEW.data, NEW.data)
        on conflict (season_id, username) do nothing;
    end if;

    return NEW;
end;
$$;

create function public.handle_season_death_reset()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
    active_season_id uuid;
    old_hours float;
    new_hours float;
begin
    -- 1. Check for Active Season
    select id into active_season_id from public.seasons where is_active = true limit 1;
    if active_season_id is null then
        return NEW;
    end if;

    -- 2. Detect Death (Robust Logic)
    old_hours := (OLD.data->>'hours_survived')::float;
    new_hours := (NEW.data->>'hours_survived')::float;

    -- Condition: Hours dropped AND (Hours are near zero OR Hours dropped significantly)
    if (new_hours < old_hours) AND
       ((new_hours < 1.0) OR (new_hours < old_hours * 0.2)) then

       -- 3. Reset Snapshot
       -- valid death detected: Update start_stats to NEW.data (current clean slate)
       update public.season_snapshots
       set start_stats = NEW.data,
           end_stats = NEW.data
       where season_id = active_season_id
       and username = NEW.username;

    end if;

    return NEW;
end;
$$;

-- ---------------------------------------------------------------------------
-- Factions
-- ---------------------------------------------------------------------------

create function public.get_faction_by_identifier(identifier text)
returns TABLE(id uuid, name text, tag text, description text, image_url text, cover_url text, owner_id uuid, moderator_ids uuid[], created_at timestamp with time zone, owner_username text, owner_avatar text, member_count bigint)
language plpgsql
set search_path = public
as $$
begin
    return query
    select
        f.id,
        f.name,
        f.tag,
        null::text as description, -- Add description column if needed later
        f.image_url,
        f.cover_url,
        f.owner_id,
        f.moderator_ids,
        f.created_at,
        coalesce(p.pz_username, p.username, 'Unknown') as owner_username,
        p.avatar_url as owner_avatar,
        (
            select count(*)
            from public.player_stats ps
            where (ps.data->'faction'->>'name') = f.name
        ) as member_count
    from public.factions f
    left join public.profiles p on p.id = f.owner_id
    where
        lower(f.tag) = lower(identifier)
        or
        public.slugify(f.name) = lower(identifier)
    limit 1;
end;
$$;

create function public.get_faction_members(faction_name_param text)
returns TABLE(username text, character_name text, avatar_url text, role text, score numeric)
language plpgsql
set search_path = public
as $$
declare
    _faction_id uuid;
    _owner_id uuid;
    _mod_ids uuid[];

    weights jsonb;
    w_zombie numeric;
    w_bandit numeric;
    w_survival numeric;
    w_economy numeric;
begin
    -- Get Weights
    select value into weights from public.system_settings where key = 'leaderboard_weights';
    w_zombie := COALESCE((weights->>'zombie_kills')::numeric, 5);
    w_bandit := COALESCE((weights->>'bandit_kills')::numeric, 10);
    w_survival := COALESCE((weights->>'survival_hours')::numeric, 1);
    w_economy := COALESCE((weights->>'economy')::numeric, 0.5);

    -- Get faction metadata for role checking
    select id, owner_id, moderator_ids into _faction_id, _owner_id, _mod_ids
    from public.factions where name = faction_name_param;

    return query
    select
        ps.username,
        coalesce(ps.data->'character'->>'name', 'Unknown')::text as character_name,
        p.avatar_url,
        case
            when p.id = _owner_id then 'owner'
            when p.id = ANY(_mod_ids) then 'moderator'
            else 'member'
        end as role,
        (
            (coalesce((ps.data->'kills'->>'zombies')::int, 0) * w_zombie) +
            (coalesce((ps.data->'kills'->>'bandits')::int, 0) * w_bandit) +
            (coalesce((ps.data->>'hours_survived')::numeric, 0) * w_survival) +
            (coalesce((ps.data->'economy'->>'earned')::numeric, 0) * w_economy)
        )::numeric as score
    from public.player_stats ps
    left join public.profiles p on p.pz_username = ps.username
    where (ps.data->'faction'->>'name') = faction_name_param
    order by
        score desc; -- Sort by score for hover card
end;
$$;

create function public.get_factions_overview_v2(limit_count integer DEFAULT 50, offset_count integer DEFAULT 0, search_query text DEFAULT NULL::text)
returns TABLE(id uuid, name text, tag text, member_count bigint, image_url text, cover_url text, owner_username text, owner_avatar text, is_active boolean, total_score numeric)
language plpgsql
set search_path = public
as $$
declare
    weights jsonb;
    w_zombie numeric;
    w_bandit numeric;
    w_survival numeric;
    w_economy numeric;
begin
    -- Get Weights
    select value into weights from public.system_settings where key = 'leaderboard_weights';
    w_zombie := COALESCE((weights->>'zombie_kills')::numeric, 5);
    w_bandit := COALESCE((weights->>'bandit_kills')::numeric, 10);
    w_survival := COALESCE((weights->>'survival_hours')::numeric, 1);
    w_economy := COALESCE((weights->>'economy')::numeric, 0.5);

    return query
    with faction_stats as (
         select
            (ps.data->'faction'->>'name') as f_name,
            count(*) as m_count,
            sum(
                greatest(0, (coalesce((ps.data->'kills'->>'zombies')::int, 0) * w_zombie)) +
                greatest(0, (coalesce((ps.data->'kills'->>'bandits')::int, 0) * w_bandit)) +
                greatest(0, (coalesce((ps.data->>'hours_survived')::numeric, 0) * w_survival)) +
                greatest(0, (coalesce((ps.data->'economy'->>'earned')::numeric, 0) * w_economy))
            ) as t_score
         from public.player_stats ps
         where (ps.data->'faction'->>'name') is not null
         group by 1
    )
    select
        f.id,
        f.name,
        f.tag,
        coalesce(fs.m_count, 0)::bigint as member_count,
        f.image_url,
        f.cover_url,
        p.username as owner_username,
        p.avatar_url as owner_avatar,
        f.is_active,
        coalesce(fs.t_score, 0)::numeric as total_score
    from public.factions f
    left join public.profiles p on p.id = f.owner_id
    left join faction_stats fs on fs.f_name = f.name
    where f.is_active = true
      and (
        search_query is null or
        f.name ilike '%' || search_query || '%' or
        f.tag ilike '%' || search_query || '%'
      )
      and coalesce(fs.m_count, 0) > 0
    order by fs.m_count desc nulls last
    limit limit_count
    offset offset_count;
end;
$$;

create function public.get_user_faction_registration_status(user_id_param uuid)
returns TABLE(has_faction boolean, faction_name text, is_registered boolean)
language plpgsql
set search_path = public
as $$
declare
    _pz_username text;
    _faction_name text;
    _is_registered boolean;
begin
    -- Get PZ Username
    select pz_username into _pz_username from public.profiles where id = user_id_param;

    if _pz_username is null then
        return query select false, null::text, false;
        return;
    end if;

    -- Get In-Game Faction
    select (data->'faction'->>'name')::text into _faction_name
    from public.player_stats
    where username = _pz_username;

    if _faction_name is null or _faction_name = '' or _faction_name = 'Loner' then
        return query select false, null::text, false;
        return;
    end if;

    -- Check Registration
    select exists(select 1 from public.factions where name = _faction_name) into _is_registered;

    return query select true, _faction_name, _is_registered;
end;
$$;

create function public.get_user_faction_role(user_id_param uuid)
returns TABLE(faction_id uuid, faction_name text, faction_tag text, role text, image_url text)
language plpgsql
set search_path = public
as $$
begin
    return query
    select
        f.id,
        f.name,
        f.tag,
        case
            when f.owner_id = user_id_param then 'owner'
            when user_id_param = ANY(f.moderator_ids) then 'moderator'
            else 'member'
        end as role,
        f.image_url
    from public.factions f
    -- Join to check if user MEMBER of this faction (via stats) OR is Owner/Mod
    -- "Am I an officer of ANY faction?"
    where f.owner_id = user_id_param
       or user_id_param = ANY(f.moderator_ids);
end;
$$;

create function public.check_faction_post_permission()
returns trigger
language plpgsql
set search_path = public
as $$
begin
    if NEW.faction_id is not null then
        if NEW.is_official_faction_post then
            -- Official Post: Must be Owner or Mod
            if not exists (
                select 1 from public.factions
                where id = NEW.faction_id
                and (owner_id = auth.uid() or auth.uid() = any(moderator_ids))
            ) then
                raise exception 'Only Owners or Moderators can create official faction posts.';
            end if;
        else
            -- Internal post: author must be in the faction according to their latest synced stats, or be owner/moderator.
            if not exists (
                select 1
                from public.player_stats ps
                join public.profiles p on p.pz_username = ps.username
                join public.factions f on f.id = NEW.faction_id
                where p.id = auth.uid()
                and (ps.data->'faction'->>'name') = f.name
            ) and not exists (
                 -- Fallback: Owner/Mod always allowed even if stats lag
                select 1 from public.factions
                where id = NEW.faction_id
                and (owner_id = auth.uid() or auth.uid() = any(moderator_ids))
            ) then
                raise exception 'You must be a member of this faction to post.';
            end if;
        end if;
    end if;
    return NEW;
end;
$$;

create function public.check_faction_storage_permission(name text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  path_parts text[];
  target_faction_id uuid;
begin
  -- Split path 'faction_id/filename'
  path_parts := string_to_array(name, '/');

  -- Must have at least folder/file structure
  if array_length(path_parts, 1) < 2 then
    return false;
  end if;

  -- Try to cast first part to UUID
  begin
    target_faction_id := path_parts[1]::uuid;
  exception when invalid_text_representation then
    return false;
  end;

  -- Check permissions (Owner or Moderator)
  -- Security Definer ensures we can read the factions table even if RLS is tricky
  return exists (
    select 1 from public.factions
    where id = target_faction_id
    and (
      owner_id = auth.uid()
      or
      (moderator_ids is not null and auth.uid() = any(moderator_ids))
    )
  );
end;
$$;

create function public.sync_factions_from_stats()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
    _is_owner boolean;
    _faction_name text;
    _faction_tag text;
    _owner_profile_id uuid;
begin
    -- 1. Extract Info
    _is_owner := (NEW.data->'faction'->>'isOwner')::boolean;
    _faction_name := NEW.data->'faction'->>'name';
    _faction_tag := NEW.data->'faction'->>'tag';

    -- 2. Clean Invalid Data
    if _faction_name is null or length(trim(_faction_name)) = 0 then
        _is_owner := false;
    end if;

    -- 3. Get Profile ID associated with this plyaer stats username
    select id into _owner_profile_id from public.profiles where pz_username = NEW.username;

    if _owner_profile_id is null then
        -- Profile not found? Can't link.
        return NEW;
    end if;

    -- 4. Handle "Departure" / "renaming" (Release old ownerships)
    -- If I used to be an owner, but now I'm NOT, OR I changed my faction name...
    -- We need to check if I own any faction that IS NOT the new faction name.

    update public.factions
    set owner_id = null
    where owner_id = _owner_profile_id
    and (_is_owner is not true or name is distinct from _faction_name);

    -- 5. Handle "Claim / Update"
    if _is_owner is true then
        -- Upsert logic:
        -- Try to insert. If name exists, update owner and tag.
        insert into public.factions (name, tag, owner_id, is_active, updated_at)
        values (_faction_name, _faction_tag, _owner_profile_id, true, now())
        on conflict (name) do update
        set
            owner_id = EXCLUDED.owner_id,
            tag = EXCLUDED.tag,
            is_active = true,
            updated_at = now();
    end if;

    return NEW;
end;
$$;

-- Moderators may edit images, but not ownership, name, tag or the moderator list.
create function public.forbid_mod_escalation()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() = any(old.moderator_ids)
     and auth.uid() is distinct from old.owner_id
     and not public.is_admin()
     and (
       new.owner_id is distinct from old.owner_id
       or new.name is distinct from old.name
       or new.tag is distinct from old.tag
       or new.moderator_ids is distinct from old.moderator_ids
     ) then
    raise exception 'Moderators can only update the image or cover.';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Social feed and graveyard
-- ---------------------------------------------------------------------------

create function public.touch_post_updated_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
BEGIN
  UPDATE posts
  SET updated_at = NOW()
  WHERE id = COALESCE(NEW.post_id, OLD.post_id);
  RETURN NULL;
END;
$$;

create function public.touch_post_via_comment_likes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
DECLARE
  p_id uuid;
BEGIN
  SELECT post_id INTO p_id FROM post_comments WHERE id = COALESCE(NEW.comment_id, OLD.comment_id);

  IF p_id IS NOT NULL THEN
    UPDATE posts SET updated_at = NOW() WHERE id = p_id;
  END IF;

  RETURN NULL;
END;
$$;

create function public.handle_player_death()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
DECLARE
    old_hours float;
    new_hours float;
    old_kills int;
    new_kills int;
    post_data jsonb;
    death_messages text[];
    random_message text;
    char_name text;
    kill_count text;
    survival_time text;
BEGIN
    -- Extract stats
    old_hours := (OLD.data->>'hours_survived')::float;
    new_hours := (NEW.data->>'hours_survived')::float;
    old_kills := (OLD.data->'kills'->>'zombies')::int;
    new_kills := (NEW.data->'kills'->>'zombies')::int;

    -- Extract Character Info
    char_name := COALESCE(OLD.data->'character'->>'name', 'Unknown Survivor');

    -- Format nicely for messages
    kill_count := old_kills::text;
    survival_time := old_hours::text || ' hours';

    -- CRITERIA FOR DEATH (ROBUST)
    -- 1. Hours must decrease (new < old)
    -- 2. Kills must not increase (new <= old) - Allow equal for pacifists or failed updates
    -- 3. Previous run must be meaningful (> 0.1 hours)
    -- 4. SIGNIFICANT DROP CHECK: New hours must be < 1.0 (fresh spawn) OR < 20% of old hours (massive loss)

    IF (new_hours < old_hours)
       AND (new_kills <= old_kills)
       AND (old_hours > 0.1)
       AND ((new_hours < 1.0) OR (new_hours < old_hours * 0.2)) THEN

        -- 1. Insert into Graveyard
        INSERT INTO public.graveyard (pz_username, died_at, stats, hours_survived, zombie_kills)
        VALUES (
            OLD.username,
            NOW(),
            OLD.data,
            old_hours,
            old_kills
        );

        -- 2. Select Random Death Message
        death_messages := ARRAY[
            -- Serious/Melancholic
            char_name || '''s journey has come to a tragic end after surviving for ' || survival_time || '.',
            'The apocalypse claims another soul. ' || char_name || ' fought bravely until the very end.',
            'Silence falls over the radio. ' || char_name || ' is gone, leaving behind a legacy of destruction.',
            char_name || ' made their last stand today. They took ' || kill_count || ' zombies with them.',
            'A grim reminder to us all: even the strongest survivors like ' || char_name || ' eventually fall.',
            'The sun sets on ' || char_name || '. Their story ends here, but their legend remains.',
            'Dust to dust. ' || char_name || ' has returned to the earth.',
            'Knox County has swallowed another. Rest now, ' || char_name || '.',

            -- Gritty/Action
            'We have confirmation. ' || char_name || ' was overwhelmed and torn apart in the field.',
            'Signal lost. ' || char_name || ' is presumed dead. Rescue mission aborted.',
            char_name || ' ran out of ammo and luck. The horde was simply too massive.',
            'Blood on the pavement. ' || char_name || ' has been terminated.',
            'Hostile forces confirmed. ' || char_name || ' is down and non-responsive.',
            'Catastrophic failure. ' || char_name || ' flatlined. Sector is compromised.',
            'They came from everywhere. ' || char_name || ' didn''t stand a chance.',
            'Grid coordinate unsafe. ' || char_name || ' verified K.I.A.',

            -- Sarcastic/Dark Humor
            'Well, that was embarrassing. ' || char_name || ' forgot to check their blind spot.',
            char_name || ' tried to hug a zombie. The zombie hugged back... with its teeth.',
            'Note to self: ' || char_name || ' was definitely NOT immune to the infection.',
            char_name || ' pressed Q at the wrong time. It was super effective!',
            'Another one bites the dust. And ' || char_name || ' was the dust.',
            'Skill issue detected. ' || char_name || ' has been removed from the server (permanently).',
            char_name || ' thought they were the main character. Spoiler: they weren''t.',
            'Have you tried not dying, ' || char_name || '?',
            'Oof. ' || char_name || ' just became zombie chow.',
            char_name || ' left the oven on... and then got eaten.'
        ];

        -- Select random element
        random_message := death_messages[floor(random() * array_length(death_messages, 1) + 1)];

        -- 3. Create a Death Log Post
        post_data := jsonb_build_object(
            'hours_survived', old_hours,
            'zombie_kills', old_kills,
            'bandit_kills', COALESCE((OLD.data->'kills'->>'bandits')::int, 0),
            'survivor_kills', COALESCE((OLD.data->'kills'->>'survivors')::int, 0),
            'character_name', char_name,
            'profession', COALESCE(OLD.data->'character'->>'profession', 'Survivor'),
            'favorite_weapon', COALESCE(OLD.data->'character'->>'favorite_weapon', 'N/A')
        );

        INSERT INTO public.posts (author_id, content, type, data)
        SELECT
            id,
            random_message,
            'death_log',
            post_data
        FROM public.profiles
        WHERE pz_username = OLD.username;

    END IF;

    RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Marketplace
-- ---------------------------------------------------------------------------

create function public.equip_item(item_uuid uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
DECLARE
    item_type TEXT;
    user_uuid UUID;
    owns_item BOOLEAN;
BEGIN
    user_uuid := auth.uid();

    -- Check ownership and get type
    SELECT m.type, TRUE
    INTO item_type, owns_item
    FROM marketplace_items m
    JOIN user_inventory u ON u.item_id = m.id
    WHERE u.user_id = user_uuid AND m.id = item_uuid;

    IF owns_item IS NULL THEN
        RETURN jsonb_build_object('success', false, 'message', 'You do not own this item');
    END IF;

    -- Update correct slot
    IF item_type = 'avatar_border' THEN
        UPDATE profiles SET equipped_border_id = item_uuid WHERE id = user_uuid;
    ELSIF item_type = 'profile_banner' THEN
        UPDATE profiles SET equipped_banner_id = item_uuid WHERE id = user_uuid;
    ELSE
        RETURN jsonb_build_object('success', false, 'message', 'Unknown item type');
    END IF;

    RETURN jsonb_build_object('success', true, 'message', 'Item equipped');
END;
$$;

create function public.unequip_item(slot_type text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
DECLARE
    user_uuid UUID;
BEGIN
    user_uuid := auth.uid();

    IF slot_type = 'avatar_border' THEN
        UPDATE profiles SET equipped_border_id = NULL WHERE id = user_uuid;
    ELSIF slot_type = 'profile_banner' THEN
        UPDATE profiles SET equipped_banner_id = NULL WHERE id = user_uuid;
    ELSE
        RETURN jsonb_build_object('success', false, 'message', 'Invalid slot type');
    END IF;

    RETURN jsonb_build_object('success', true, 'message', 'Item unequipped');
END;
$$;

-- Price, type and character always come from trusted tables, whatever the insert said.
create function public.fill_marketplace_transaction()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item public.marketplace_items;
  v_pz_username text;
begin
  select * into v_item from public.marketplace_items where id = new.item_id;
  if not found or coalesce(v_item.is_archived, false) or not v_item.is_marketable then
    raise exception 'This item is not for sale.';
  end if;

  select pz_username into v_pz_username from public.profiles where id = new.user_id and is_linked;
  if v_pz_username is null then
    raise exception 'A linked character is required.';
  end if;

  new.price := v_item.price_pulps;
  new.item_type := v_item.type;
  new.pz_username := v_pz_username;
  new.status := 'PENDING';
  new.error := null;
  return new;
end;
$$;

create function public.increment_item_purchase_count(item_uuid uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.marketplace_items
  set purchase_count = coalesce(purchase_count, 0) + 1
  where id = item_uuid;
$$;

-- ---------------------------------------------------------------------------
-- Pineapple Pass
-- ---------------------------------------------------------------------------

create function public.process_pineapple_pass_xp()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
DECLARE
    active_pass RECORD;
    matrix_row RECORD;
    old_val NUMERIC;
    new_val NUMERIC;
    delta NUMERIC;
    xp_gained INTEGER := 0;
BEGIN
    -- 1. Get the currently active Pineapple Pass
    SELECT * INTO active_pass
    FROM public.pineapple_passes
    WHERE status = 'published' AND (end_at IS NULL OR end_at > NOW())
    LIMIT 1;

    -- If no active pass, do nothing
    IF NOT FOUND THEN
        RETURN NEW;
    END IF;

    -- 2. Iterate through the XP matrix for this pass
    FOR matrix_row IN
        SELECT stat_jsonpath, xp_per_unit
        FROM public.pineapple_pass_xp_matrix
        WHERE pass_id = active_pass.id
    LOOP
        -- Extract OLD value safely. Default to 0 if not found or cannot cast.
        -- jsonb_path_query_first returns a jsonb value, we cast to numeric.
        BEGIN
            old_val := (jsonb_path_query_first(OLD.data, matrix_row.stat_jsonpath::jsonpath))::text::numeric;
        EXCEPTION WHEN OTHERS THEN
            old_val := 0;
        END;
        IF old_val IS NULL THEN old_val := 0; END IF;

        -- Extract NEW value safely
        BEGIN
            new_val := (jsonb_path_query_first(NEW.data, matrix_row.stat_jsonpath::jsonpath))::text::numeric;
        EXCEPTION WHEN OTHERS THEN
            new_val := 0;
        END;
        IF new_val IS NULL THEN new_val := 0; END IF;

        -- Calculate delta
        delta := new_val - old_val;

        -- If the user gained stats, calculate XP
        IF delta > 0 THEN
            xp_gained := xp_gained + (delta * matrix_row.xp_per_unit);
        END IF;
    END LOOP;

    -- 3. Apply XP to the user's progress if any XP was gained
    IF xp_gained > 0 THEN
        -- We need the user's UUID from the profiles table based on the pz_username (which is NEW.username in player_stats)
        DECLARE
            target_profile_id UUID;
            current_xp INTEGER;
            new_total_xp INTEGER;
            calc_level INTEGER := 0;
        BEGIN
            SELECT id INTO target_profile_id
            FROM public.profiles
            WHERE pz_username = NEW.username
            LIMIT 1;

            IF FOUND THEN
                -- Upsert progress
                INSERT INTO public.pineapple_pass_user_progress (user_id, pass_id, total_xp, current_level, updated_at)
                VALUES (target_profile_id, active_pass.id, xp_gained, 0, NOW())
                ON CONFLICT (user_id, pass_id)
                DO UPDATE SET
                    total_xp = public.pineapple_pass_user_progress.total_xp + EXCLUDED.total_xp,
                    updated_at = NOW()
                RETURNING total_xp INTO new_total_xp;

                -- 4. Calculate their current level based on total_xp matching the pass_levels table
                -- For example, if Level 1 is 100 XP, Level 2 is 300 XP etc.
                SELECT COALESCE(MAX(level), 0) INTO calc_level
                FROM public.pineapple_pass_levels
                WHERE pass_id = active_pass.id AND xp_required <= new_total_xp;

                -- Update the computed level
                UPDATE public.pineapple_pass_user_progress
                SET current_level = calc_level
                WHERE user_id = target_profile_id AND pass_id = active_pass.id;
            END IF;
        END;
    END IF;

    RETURN NEW;
END;
$$;

create function private.rotate_weekly_challenges()
returns void
language plpgsql
security definer
set search_path = public
as $$
DECLARE
    new_start TIMESTAMPTZ := NOW();
    current_wednesday TIMESTAMPTZ := date_trunc('week', NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' + INTERVAL '2 days 4 hours';
    new_end TIMESTAMPTZ := CASE
        WHEN NOW() >= current_wednesday THEN current_wednesday + INTERVAL '7 days'
        ELSE current_wednesday
    END;
    prev_start TIMESTAMPTZ := NOW() - INTERVAL '7 days';
BEGIN
    -- Terminate currently active challenges so they don't overlap with the new rotation
    UPDATE public.pineapple_pass_active_challenges
    SET week_end_at = NOW()
    WHERE week_end_at > NOW();

    INSERT INTO public.pineapple_pass_active_challenges (challenge_id, week_start_at, week_end_at)
    SELECT wc.id, new_start, new_end
    FROM public.pineapple_pass_weekly_challenges wc
    LEFT JOIN (
        -- Identify challenges that were active in the prior week
        SELECT challenge_id
        FROM public.pineapple_pass_active_challenges
        WHERE week_start_at >= prev_start
    ) prev_active ON wc.id = prev_active.challenge_id
    -- Reduce pick rate by 90% (0.1x weight) for recently used challenges
    ORDER BY random() * CASE WHEN prev_active.challenge_id IS NOT NULL THEN 0.1 ELSE 1.0 END DESC
    LIMIT 3;
END;
$$;

create function public.process_weekly_challenge_progress()
returns TRIGGER
language plpgsql
security definer
set search_path = public
as $$
DECLARE
    active_chal RECORD;
    target_profile_id UUID;
    old_val NUMERIC;
    new_val NUMERIC;
    delta_val NUMERIC;
BEGIN
    -- Only bother mapping to profile if there's any active challenges right now
    IF NOT EXISTS (SELECT 1 FROM public.pineapple_pass_active_challenges WHERE NOW() BETWEEN week_start_at AND week_end_at) THEN
        RETURN NEW;
    END IF;

    -- Map pz_username to profiles UUID
    SELECT id INTO target_profile_id
    FROM public.profiles
    WHERE pz_username = NEW.username
    LIMIT 1;

    IF NOT FOUND THEN RETURN NEW; END IF;

    -- Iterate active challenges for the current week
    FOR active_chal IN
        SELECT ac.id as active_id, wc.stat_path_notation
        FROM public.pineapple_pass_active_challenges ac
        JOIN public.pineapple_pass_weekly_challenges wc ON wc.id = ac.challenge_id
        WHERE NOW() BETWEEN ac.week_start_at AND ac.week_end_at
    LOOP
        -- Extract OLD JSON stat
        BEGIN
            old_val := (jsonb_path_query_first(OLD.data, ('$.' || active_chal.stat_path_notation)::jsonpath))::text::numeric;
        EXCEPTION WHEN OTHERS THEN old_val := 0; END;
        IF old_val IS NULL THEN old_val := 0; END IF;

        -- Extract NEW JSON stat
        BEGIN
            new_val := (jsonb_path_query_first(NEW.data, ('$.' || active_chal.stat_path_notation)::jsonpath))::text::numeric;
        EXCEPTION WHEN OTHERS THEN new_val := 0; END;
        IF new_val IS NULL THEN new_val := 0; END IF;

        delta_val := new_val - old_val;

        -- Accumulate ONLY if delta is positive (ignores massive negative drops from character deaths)
        IF delta_val > 0 THEN
            INSERT INTO public.pineapple_pass_user_challenge_progress (user_id, active_challenge_id, current_progress, updated_at)
            VALUES (target_profile_id, active_chal.active_id, delta_val, NOW())
            ON CONFLICT (user_id, active_challenge_id)
            DO UPDATE SET
                current_progress = public.pineapple_pass_user_challenge_progress.current_progress + EXCLUDED.current_progress,
                updated_at = NOW();
        END IF;
    END LOOP;

    RETURN NEW;
END;
$$;

create function public.process_weekly_challenge_death_reset()
returns TRIGGER
language plpgsql
security definer
set search_path = public
as $$
DECLARE
    curr_hours DOUBLE PRECISION;
    prev_hours DOUBLE PRECISION;
    target_profile_id UUID;
BEGIN
    prev_hours := (OLD.data->>'hours_survived')::DOUBLE PRECISION;
    curr_hours := (NEW.data->>'hours_survived')::DOUBLE PRECISION;

    prev_hours := COALESCE(prev_hours, 0);
    curr_hours := COALESCE(curr_hours, 0);

    -- DETECT DEATH: If hours_survived drops, player died/reset
    IF (curr_hours < prev_hours) THEN
        -- Link profile
        SELECT id INTO target_profile_id
        FROM public.profiles
        WHERE pz_username = NEW.username
        LIMIT 1;

        IF target_profile_id IS NOT NULL THEN
            -- Wipe progress for incomplete active challenges with reset_on_death flag
            UPDATE public.pineapple_pass_user_challenge_progress ppucp
            SET current_progress = 0, updated_at = NOW()
            FROM public.pineapple_pass_active_challenges ac
            JOIN public.pineapple_pass_weekly_challenges wc ON wc.id = ac.challenge_id
            WHERE ppucp.active_challenge_id = ac.id
              AND ppucp.user_id = target_profile_id
              AND ppucp.is_completed = false
              AND wc.reset_on_death = true
              AND NOW() BETWEEN ac.week_start_at AND ac.week_end_at;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

-- Manual rotation from the admin panel. The weekly cron job calls the private version.
create function public.rotate_weekly_challenges()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform private.assert_admin();
  perform private.rotate_weekly_challenges();
end;
$$;

-- Marks a finished weekly challenge as claimed and adds its XP, exactly once.
create function public.claim_weekly_challenge(p_active_challenge_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_requirement integer;
  v_xp integer;
  v_progress public.pineapple_pass_user_challenge_progress;
  v_pass uuid;
  v_total integer;
begin
  if v_user is null then
    return jsonb_build_object('success', false, 'error', 'Unauthorized');
  end if;

  select wc.stat_requirement, wc.xp_reward into v_requirement, v_xp
  from public.pineapple_pass_active_challenges ac
  join public.pineapple_pass_weekly_challenges wc on wc.id = ac.challenge_id
  where ac.id = p_active_challenge_id and now() between ac.week_start_at and ac.week_end_at;
  if not found then
    return jsonb_build_object('success', false, 'error', 'Challenge is no longer active or could not be found.');
  end if;

  select * into v_progress
  from public.pineapple_pass_user_challenge_progress
  where user_id = v_user and active_challenge_id = p_active_challenge_id
  for update;
  if not found then
    return jsonb_build_object('success', false, 'error', 'No progress found for this challenge. Please play the game first!');
  end if;
  if v_progress.is_completed then
    return jsonb_build_object('success', false, 'error', 'Challenge already claimed.');
  end if;
  if v_progress.current_progress < v_requirement then
    return jsonb_build_object('success', false, 'error',
      format('Challenge not finished: %s / %s', v_progress.current_progress, v_requirement));
  end if;

  update public.pineapple_pass_user_challenge_progress
  set is_completed = true, completed_at = now()
  where user_id = v_user and active_challenge_id = p_active_challenge_id;

  select id into v_pass from public.pineapple_passes where status = 'published' limit 1;
  if v_pass is not null then
    insert into public.pineapple_pass_user_progress (user_id, pass_id, total_xp)
    values (v_user, v_pass, v_xp)
    on conflict (user_id, pass_id) do update
      set total_xp = pineapple_pass_user_progress.total_xp + excluded.total_xp, updated_at = now()
    returning total_xp into v_total;

    update public.pineapple_pass_user_progress
    set current_level = (
      select coalesce(max(level), 0) from public.pineapple_pass_levels
      where pass_id = v_pass and xp_required <= v_total
    )
    where user_id = v_user and pass_id = v_pass;
  end if;

  return jsonb_build_object('success', true);
end;
$$;

-- A reward that was already claimed cannot be queued again.
create function public.block_claimed_delivery()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.level_id is not null and exists (
    select 1 from public.pineapple_pass_rewards_claimed
    where user_id = new.user_id and level_id = new.level_id
  ) then
    raise exception 'Reward already claimed.';
  end if;
  return new;
end;
$$;

-- Hands one queue row to the game and records the claim, all in one transaction.
-- The caller must already hold a lock on the row.
create function private.deliver_queue_row(p_row public.item_delivery_queue)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deliver boolean := true;
begin
  if p_row.user_id is not null and p_row.pass_id is not null and p_row.level_id is not null then
    insert into public.pineapple_pass_rewards_claimed (user_id, pass_id, level_id)
    values (p_row.user_id, p_row.pass_id, p_row.level_id)
    on conflict (user_id, level_id) do nothing;
    v_deliver := found; -- false when the reward was claimed before
  end if;

  if v_deliver then
    insert into public.tebex_queue (username, command_type, command_data)
    values (
      p_row.pz_username,
      coalesce(p_row.tebex_command_type, 'ITEM'),
      coalesce(p_row.tebex_command_data, p_row.item_id || ',' || coalesce(p_row.item_count, 1))
    );
  end if;

  update public.item_delivery_queue
  set status = 'COMPLETED', error = null, processed_at = now()
  where id = p_row.id;
  return v_deliver;
end;
$$;

-- Bridge: the game confirmed the player can receive the item.
create function public.complete_item_delivery(p_queue_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.item_delivery_queue;
begin
  select * into v_row from public.item_delivery_queue where id = p_queue_id for update;
  if not found or v_row.status not in ('PENDING', 'VALIDATING', 'VALIDATED') then
    return false;
  end if;
  return private.deliver_queue_row(v_row);
end;
$$;

-- Player: "my inventory is full, deliver anyway". Only the owner, only after that exact
-- failure, and only once.
create function public.force_item_delivery(p_queue_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.item_delivery_queue;
begin
  select * into v_row from public.item_delivery_queue
  where id = p_queue_id and user_id = auth.uid()
  for update;
  if not found then
    raise exception 'Delivery not found.';
  end if;
  if v_row.status <> 'FAILED' or v_row.error is distinct from 'INVENTORY_FULL' then
    raise exception 'This delivery cannot be forced.';
  end if;
  return private.deliver_queue_row(v_row);
end;
$$;

-- ---------------------------------------------------------------------------
-- Tebex
-- ---------------------------------------------------------------------------

-- Records one completed payment: purchase history, in-game commands and milestone
-- rewards. Service role only. Returns false when the payment was already recorded, so
-- Tebex can retry a webhook as often as it likes.
--
-- p_products: [{"id": 123, "name": "VIP", "price": 9.99}, ...]
create function public.record_tebex_payment(
  p_transaction_id text,
  p_username text,
  p_products jsonb,
  p_currency text,
  p_store_currency text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product record;
  v_custom_price numeric;
  v_total numeric;
begin
  -- One payment per player at a time, so milestone rewards cannot be granted twice.
  perform pg_advisory_xact_lock(hashtextextended('tebex:' || p_username, 0));

  insert into public.tebex_payments (transaction_id, username)
  values (p_transaction_id, p_username)
  on conflict do nothing;
  if not found then
    return false;
  end if;

  for v_product in
    select * from jsonb_to_recordset(p_products) as x(id bigint, name text, price numeric)
  loop
    -- A custom price on the mapping replaces the paid price in the purchase history.
    select max(custom_price) into v_custom_price
    from public.tebex_package_mappings
    where package_id = v_product.id and custom_price > 0;

    insert into public.tebex_purchases (package_id, package_name, username, transaction_id, price_paid, currency)
    values (
      v_product.id, v_product.name, p_username, p_transaction_id,
      coalesce(v_custom_price, v_product.price, 0),
      case when v_custom_price is not null then p_store_currency else p_currency end
    );

    insert into public.tebex_queue (username, command_type, command_data)
    select p_username, command_type, command_data
    from public.tebex_package_mappings
    where package_id = v_product.id
    order by id;
  end loop;

  -- Milestones: grant each reward the player has reached and never received.
  select coalesce(sum(price_paid), 0) into v_total
  from public.tebex_purchases where username = p_username;

  insert into public.tebex_queue (username, command_type, command_data)
  select distinct p_username, r.command_type, r.command_data
  from public.tebex_milestone_rewards r
  join public.tebex_milestone_levels l on l.id = r.level_id
  where l.threshold_amount <= v_total
    and not exists (
      select 1 from public.tebex_queue q
      where q.username = p_username
        and q.command_type = r.command_type
        and q.command_data = r.command_data
    );

  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create trigger guard_profile_columns
  before update on public.profiles
  for each row execute function public.guard_profile_columns();

-- player_stats: every sync from the game fans out from here. Triggers on the same event
-- run in alphabetical order.
create trigger on_player_stats_insert
  after insert on public.player_stats
  for each row execute function public.handle_new_player_season();
create trigger on_player_stats_faction_sync
  after insert or update of data on public.player_stats
  for each row execute function public.sync_factions_from_stats();
create trigger on_player_death
  after update on public.player_stats
  for each row execute function public.handle_player_death();
create trigger on_player_stats_death_reset
  after update on public.player_stats
  for each row execute function public.handle_season_death_reset();
create trigger on_player_stats_pineapple_pass
  after update on public.player_stats
  for each row execute function public.process_pineapple_pass_xp();
create trigger on_player_stats_weekly_progress
  after update on public.player_stats
  for each row execute function public.process_weekly_challenge_progress();
create trigger on_player_stats_weekly_death_reset
  after update on public.player_stats
  for each row execute function public.process_weekly_challenge_death_reset();
create trigger trigger_leaderboard_direct
  after update on public.player_stats
  for each row execute function public.on_leaderboard_update_direct();

create trigger on_faction_mod_update
  before update on public.factions
  for each row execute function public.forbid_mod_escalation();
create trigger on_post_insert_faction_check
  before insert on public.posts
  for each row execute function public.check_faction_post_permission();
create trigger touch_post_on_comment
  after insert or update or delete on public.post_comments
  for each row execute function public.touch_post_updated_at();
create trigger touch_post_on_like
  after insert or delete on public.post_likes
  for each row execute function public.touch_post_updated_at();
create trigger touch_post_on_comment_like
  after insert or delete on public.comment_likes
  for each row execute function public.touch_post_via_comment_likes();
create trigger set_announcements_updated_at
  before update on public.announcements
  for each row execute function public.handle_updated_at();

create trigger fill_marketplace_transaction
  before insert on public.marketplace_transactions
  for each row execute function public.fill_marketplace_transaction();
create trigger block_claimed_delivery
  before insert on public.item_delivery_queue
  for each row execute function public.block_claimed_delivery();
