-- Realtime: the bridge and the website react to row changes in these tables.

alter publication supabase_realtime add table
  -- bridge
  public.profiles,
  public.tebex_queue,
  public.marketplace_transactions,
  public.item_processing_queue,
  public.item_delivery_queue,
  -- website
  public.posts,
  public.post_comments,
  public.post_likes,
  public.comment_likes,
  public.player_stats,
  public.tebex_purchases,
  public.system_settings,
  public.pineapple_pass_user_progress,
  public.pineapple_pass_user_challenge_progress,
  public.pineapple_pass_rewards_claimed;

alter table public.pineapple_pass_user_challenge_progress replica identity full;

-- Weekly challenges rotate every Wednesday at 04:00 UTC. Change the schedule here and the
-- matching "2 days 4 hours" offset in private.rotate_weekly_challenges.
-- Without pg_cron everything else still works; rotate from the admin panel instead.
do $$
begin
  create extension if not exists pg_cron;
exception when others then
  raise notice 'pg_cron is not available, so weekly challenges will not rotate on their own (%).', sqlerrm;
end $$;

do $$
begin
  if to_regclass('cron.job') is not null then
    perform cron.schedule(
      'rotate_weekly_challenges', '0 4 * * 3', 'select private.rotate_weekly_challenges()');
  end if;
end $$;
