# Configuration

There are three places with settings: the website's `.env.local`, the bridge's `.env`, and one value in the database.

**Never share or commit an `.env` file.** Git ignores them in this repository. Only the `.env.example` files, which have no real values, are published.

## Website (`apps/web/.env.local`)

Copy `apps/web/.env.example` to `apps/web/.env.local`. On a host such as Vercel, enter the same names in its settings page.

Values that start with `NEXT_PUBLIC_` are visible to everyone and are fixed when the site is built. Build again after you change one.

| Variable | Required | What it is, and where to get it |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase dashboard > Project Settings > API (or Data API) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Same place. The `anon` or publishable key. It is safe to be public |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Same place. The `service_role` or secret key. **Secret**: it skips all security rules |
| `NEXT_PUBLIC_SITE_NAME` | No | Name of your server |
| `NEXT_PUBLIC_SITE_TAGLINE` | No | Short line under the name in the menu |
| `NEXT_PUBLIC_SITE_LOGO` | No | A file in `apps/web/public`, such as `/logo.png`, or a full address |
| `NEXT_PUBLIC_SITE_URL` | For the store | Address of your site, such as `https://example.com`. Tebex sends buyers back to it |
| `NEXT_PUBLIC_DISCORD_INVITE_URL` | No | Invite link. Empty hides the Discord buttons |
| `NEXT_PUBLIC_SERVER_NODES` | No | Address of your game server, see below. Empty turns the server status off |
| `NEXT_PUBLIC_SERVER_PORT` | No | Game port. Default `16261` |
| `DISCORD_GUILD_ID` | For admins | ID of your Discord server. In Discord turn on Settings > Advanced > Developer Mode, then right-click your server > Copy Server ID |
| `TEBEX_PUBLIC_TOKEN` | For the store | Tebex panel > Integrations > API keys |
| `TEBEX_SECRET_KEY` | For the store | Same place. **Secret** |
| `TEBEX_WEBHOOK_SECRET` | For the store | Tebex panel > Integrations > Webhooks. **Secret** |
| `NEXT_PUBLIC_STORE_CURRENCY` | No | Three-letter code, such as `USD` or `EUR`. Default `USD` |
| `NEXT_PUBLIC_DONOR_THRESHOLD` | No | Milestone amount from which a player is a donor. Default `500`. `0` makes everyone a donor |
| `STEAM_API_KEY` | No | For the Workshop list in the admin panel. <https://steamcommunity.com/dev/apikey>. **Secret** |
| `WORKSHOP_UPDATES_CHANNEL_ID` | No | Discord channel ID saved with each tracked Workshop mod. The bot that used it is not included |
| `ENABLE_DEV_LOGIN` | No | `true` turns on `/dev-login`. It works only with `npm run dev`, never in a real build |

### Server addresses

```bash
NEXT_PUBLIC_SERVER_NODES="Main Server|203.0.113.10|https://ping.example.com,Asia Proxy|203.0.113.20"
```

Each entry is `Label|address|ping URL`, with commas between entries. The first is the game server. Any others are shown as proxies. The ping URL is optional: a browser cannot ping a game server, so it measures how fast this web address answers. It must use HTTPS and allow requests from your site (CORS).

### Running without a store

Leave the three `TEBEX_` values empty. The store page then says that nothing is for sale. Without a store nobody can become a donor, so set `NEXT_PUBLIC_DONOR_THRESHOLD=0` if you want everyone to use the cosmetics shop and the premium pass.

## Bridge (`apps/bridge/.env`)

| Variable | Required | What it is |
| --- | --- | --- |
| `SUPABASE_URL` | Yes | Same value as `NEXT_PUBLIC_SUPABASE_URL` |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Same value as on the website. **Secret** |
| `PZ_SERVER_PATH` | Yes | The game server's `Zomboid/Lua` folder, such as `/home/pzserver/Zomboid/Lua` or `C:/Users/you/Zomboid/Lua` |
| `STEAM_WORKSHOP_PATH` | No | Workshop folder that ends in `content/108600`. Used to find icons of modded items. Without it the bridge only looks on the PZ Wiki |

## Database

The Discord role that makes someone an admin is stored in the database. Run this in the Supabase dashboard > SQL Editor:

```sql
update private.app_config set value = 'YOUR_ROLE_ID' where key = 'admin_discord_role_id';
```

To get the ID, right-click the role in Discord > Copy Role ID (Developer Mode must be on). While the value is empty, nobody is an admin.

Everything else, such as leaderboard points, the monthly goal, packages, milestones, seasons and the pass, is set in the admin panel at `/admin`.

## Changing the look and the texts

- Colours and fonts: `apps/web/app/globals.css`
- Landing page: `apps/web/components/landing/`
- Store introduction: `apps/web/components/store/store-welcome-dialog.tsx`. It still describes the ranks and rewards of the original server. **Change this text before you open a store.**
- Store FAQ and terms: admin panel > System
