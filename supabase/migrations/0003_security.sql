-- Who can read and write what.
--
-- The website's browser code talks to Supabase directly with the public anon key, so
-- these policies are the real security boundary, not the website's own checks.
--
--   anon / authenticated : limited by the policies below
--   service_role         : bypasses RLS; used only by the bridge and trusted server code

-- ---------------------------------------------------------------------------
-- Table privileges
-- ---------------------------------------------------------------------------

grant usage on schema public to anon, authenticated, service_role;
grant select on all tables in schema public to anon, authenticated;
grant insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

do $$
declare
  t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Tables with no policy at all are reachable only by the service role:
--   pending_links (link codes), ping_preferences, tebex_payments, item_processing_queue

-- ---------------------------------------------------------------------------
-- Function privileges: nothing by default, then an explicit list
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema public from public, anon, authenticated;
revoke all on schema private from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on all functions in schema public to service_role;

-- Used by policies and by public pages.
grant execute on function
  public.get_admin_role_id(),
  public.is_admin(),
  public.slugify(text),
  public.resolve_scheduled_seasons(),
  public.get_leaderboard(uuid, integer, integer),
  public.get_leaderboard_count(uuid, text),
  public.get_user_rank(text, uuid),
  public.get_top_earners(uuid, integer),
  public.get_user_earner_rank(text, uuid),
  public.get_top_factions(uuid, integer),
  public.get_user_faction_rank(text, uuid),
  public.get_global_stats(),
  public.get_faction_by_identifier(text),
  public.get_faction_members(text),
  public.get_factions_overview_v2(integer, integer, text)
to anon, authenticated;

-- Signed-in users. The admin functions in this list check the caller themselves.
grant execute on function
  public.search_players(text),
  public.get_user_faction_registration_status(uuid),
  public.get_user_faction_role(uuid),
  public.check_faction_storage_permission(text),
  public.equip_item(uuid),
  public.unequip_item(text),
  public.claim_weekly_challenge(uuid),
  public.force_item_delivery(uuid),
  public.upsert_system_setting(text, jsonb),
  public.start_season(text, text, timestamptz, timestamptz, jsonb),
  public.activate_season(uuid),
  public.end_season(boolean),
  public.rotate_weekly_challenges()
to authenticated;

-- Service role only: claim_link_code, record_tebex_payment, complete_item_delivery,
-- increment_item_purchase_count.

-- ---------------------------------------------------------------------------
-- Public content that admins manage
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array[
    'announcements', 'system_settings', 'system_dialogs', 'showcase_slides',
    'seasons', 'season_snapshots', 'leaderboard_blacklist',
    'marketplace_items', 'marketplace_themes', 'marketplace_item_themes',
    'marketplace_bundle_contents', 'marketplace_collections', 'marketplace_collection_items',
    'tebex_package_mappings', 'tebex_upgrades', 'tebex_milestone_levels', 'tebex_milestone_rewards',
    'pineapple_passes', 'pineapple_pass_levels', 'pineapple_pass_xp_matrix',
    'pineapple_pass_weekly_challenges', 'wm_details', 'workshop_tracks'
  ] loop
    execute format('create policy "Anyone can read" on public.%I for select using (true)', t);
    execute format(
      'create policy "Admins can write" on public.%I for all to authenticated '
      'using ((select public.is_admin())) with check ((select public.is_admin()))', t);
  end loop;

  -- Written only by the bridge, by triggers or by server code.
  foreach t in array array[
    'player_stats', 'pz_items', 'graveyard', 'leaderboard_snapshots',
    'pineapple_pass_active_challenges', 'tebex_purchases'
  ] loop
    execute format('create policy "Anyone can read" on public.%I for select using (true)', t);
  end loop;
end $$;

-- Admins can record a donation that was paid outside Tebex.
create policy "Admins can add" on public.tebex_purchases for insert to authenticated
  with check ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Profiles, factions and the social feed
-- ---------------------------------------------------------------------------

-- Rows are created by the on_auth_user_created trigger, so there is no insert policy.
-- The guard_profile_columns trigger limits which columns an owner can change.
create policy "Anyone can read" on public.profiles for select using (true);
create policy "Owners can edit" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "Anyone can read" on public.factions for select using (true);
create policy "Admins can write" on public.factions for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Owners and moderators can edit" on public.factions for update to authenticated
  using ((select auth.uid()) = owner_id or (select auth.uid()) = any (moderator_ids));

create policy "Anyone can read" on public.posts for select using (true);
create policy "Authors can insert" on public.posts for insert to authenticated
  with check ((select auth.uid()) = author_id);
create policy "Authors can edit" on public.posts for update to authenticated
  using ((select auth.uid()) = author_id) with check ((select auth.uid()) = author_id);
create policy "Authors can delete" on public.posts for delete to authenticated
  using ((select auth.uid()) = author_id);

do $$
declare
  t text;
begin
  foreach t in array array['post_likes', 'post_comments', 'comment_likes', 'post_views'] loop
    execute format('create policy "Anyone can read" on public.%I for select using (true)', t);
    execute format('create policy "Owners can insert" on public.%I for insert to authenticated '
      'with check ((select auth.uid()) = user_id)', t);
  end loop;
  foreach t in array array['post_likes', 'post_comments', 'comment_likes'] loop
    execute format('create policy "Owners can edit" on public.%I for update to authenticated '
      'using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "Owners can delete" on public.%I for delete to authenticated '
      'using ((select auth.uid()) = user_id)', t);
  end loop;

  -- Private to each user, and written only by server code.
  foreach t in array array[
    'user_inventory', 'marketplace_transactions', 'item_delivery_queue',
    'pineapple_pass_user_progress', 'pineapple_pass_rewards_claimed',
    'pineapple_pass_user_challenge_progress'
  ] loop
    execute format('create policy "Owners can read" on public.%I for select to authenticated '
      'using ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

create policy "Players can read their own deliveries" on public.tebex_queue for select to authenticated
  using (username = (select pz_username from public.profiles where id = (select auth.uid())));

-- ---------------------------------------------------------------------------
-- Storage
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
select b, b, true, 10485760, array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif']
from unnest(array[
  'avatars', 'covers', 'post_images',      -- <user id>/<file>
  'factions',                              -- <faction id>/<file>
  'decorations', 'milestones', 'season_logos', 'system', -- admins
  'item-icons'                             -- bridge only
]) as b
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "Public buckets are readable" on storage.objects for select using (
  bucket_id in ('avatars', 'covers', 'post_images', 'factions', 'decorations',
                'milestones', 'season_logos', 'system', 'item-icons')
);

create policy "Users manage their own folder" on storage.objects for all to authenticated
  using (
    bucket_id in ('avatars', 'covers', 'post_images')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id in ('avatars', 'covers', 'post_images')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Faction officers manage their faction folder" on storage.objects for all to authenticated
  using (bucket_id = 'factions' and public.check_faction_storage_permission(name))
  with check (bucket_id = 'factions' and public.check_faction_storage_permission(name));

create policy "Admins manage site images" on storage.objects for all to authenticated
  using (
    bucket_id in ('factions', 'decorations', 'milestones', 'season_logos', 'system')
    and (select public.is_admin())
  )
  with check (
    bucket_id in ('factions', 'decorations', 'milestones', 'season_logos', 'system')
    and (select public.is_admin())
  );
