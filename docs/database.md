# Database

Everything is in `supabase/migrations` and is applied in this order:

| File | What it makes |
| --- | --- |
| `0001_tables.sql` | Tables, indexes and the private settings |
| `0002_functions.sql` | Functions and triggers |
| `0003_security.sql` | Who can read and write what, and the image folders |
| `0004_realtime_and_cron.sql` | Live updates and the weekly schedule |
| `0005_defaults.sql` | Rows the site needs, such as the "System" user |

`seed.sql` has made-up players for local testing. Never run it on a live project.

They were rebuilt from the original database and its scripts. They are meant for a **new, empty** project, not as an update of an existing one.

## Main tables

| Table | What is in it |
| --- | --- |
| `profiles` | One row per website user. `pz_username` is the linked player, `pulps` a copy of the in-game balance |
| `player_stats` | The latest stats of each linked player, as JSON |
| `pending_links` | Link codes. Nobody can read it through the API |
| `posts`, `post_comments`, `post_likes`, `comment_likes` | The feed |
| `factions` | Filled from the stats |
| `seasons`, `season_snapshots`, `leaderboard_snapshots`, `leaderboard_blacklist` | Leaderboards |
| `marketplace_*`, `user_inventory` | Cosmetics and who owns them |
| `pineapple_pass*` | Pass, levels, XP rules, progress, claims and weekly challenges |
| `tebex_*` | Packages, milestones, purchases, and `tebex_queue`: rewards on their way to the game |
| `item_delivery_queue` | Pass items that wait for the "is there room" check |
| `item_processing_queue`, `pz_items` | Items to look up, and the results |
| `private.app_config` | The admin role ID |

The name "tebex" stayed in some places because the store came first. `tebex_queue` and `tebex_incoming.txt` carry all rewards, also those of the pass.

## Security

- Every table has row level security. Without a matching rule, nothing is allowed.
- `is_admin()` checks if the signed-in user has the admin role. All admin rules use it.
- A trigger on `profiles` stops users from changing their own `pz_username`, `is_linked`, `pulps`, roles or equipped items.
- Steps that must happen together, or only once, are database functions: `claim_link_code`, `record_tebex_payment`, `complete_item_delivery`, `force_item_delivery` and `claim_weekly_challenge`.
- Images: users can only write to their own folder, faction images are for faction leaders, and the rest is for admins. Images only, up to 10 MB.

## Weekly challenges

`pg_cron` picks three new challenges every Wednesday at 04:00 UTC. To change the time, change it in `0004_realtime_and_cron.sql` **and** the matching offset in `private.rotate_weekly_challenges`. Without `pg_cron`, use the button in Admin > Seasons > Pineapple Pass.

## Tests

```bash
cd supabase/tests
npm ci
npm test
```

This starts a temporary Postgres, applies everything and plays attacks and normal use as different users. It does not need Docker.

To test on a real local Supabase (needs Docker):

```bash
npx supabase start
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres npm test --prefix supabase/tests
```
