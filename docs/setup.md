# Setup

> **This project is meant as a reference and does not work out of the box.** These steps were not tested from start to end on a real server. Expect to solve problems yourself, and read the [known issues](known-issues.md) and [SECURITY.md](../SECURITY.md) before you let real players in.

This guide describes the way from nothing to a linked player whose stats show on the website.

## What you need

- A **Project Zomboid Build 41** server on a machine where you can run programs and reach the files: a VPS, a dedicated machine or your own computer. A rented game server with only a control panel will not work, because the bridge has to run next to the game.
- [Node.js](https://nodejs.org) **22.18 or newer** and [Git](https://git-scm.com) on your computer. Node.js 22 or newer on the game server too.
- A free [Supabase](https://supabase.com) account.
- A [Discord](https://discord.com) server that you own. Players sign in with Discord.
- Somewhere to host the website, such as [Vercel](https://vercel.com), or any machine with Node.js.

Get the code:

```bash
git clone https://github.com/Bikszxc/potd-web-framework.git
cd potd-web-framework
```

## Step 1: Database

1. In the Supabase dashboard create a **new, empty** project. Save the database password.
2. In a terminal, in the `potd-web-framework` folder:

   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```

   The project ref is the part of the dashboard address after `/project/`. `db push` lists the migrations and asks before it applies them.

   Do **not** add `--include-seed`. The seed is made-up test data.
3. Check the dashboard > Table Editor. You should see tables such as `profiles` and `player_stats`.

If you cannot use the command line, open the dashboard > SQL Editor and run the files in `supabase/migrations` one at a time, in the order of their numbers.

> Weekly challenges change by themselves with the `pg_cron` extension. If a message says it is not available, turn it on in dashboard > Database > Extensions, then run `0004_realtime_and_cron.sql` from the `do $$` lines down. You can also rotate them by hand in the admin panel.

## Step 2: Discord sign-in

1. Go to the [Discord Developer Portal](https://discord.com/developers/applications) > New Application.
2. Open **OAuth2**. Copy the Client ID and create a Client Secret.
3. Under Redirects add `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`.
4. In the Supabase dashboard > Authentication > Sign In / Providers > Discord, turn it on and paste both values.
5. In Authentication > URL Configuration, set the Site URL to your website's address. Add these Redirect URLs:
   - `http://localhost:3000/auth/callback`
   - `https://YOUR_WEBSITE/auth/callback`

## Step 3: Website

1. Make the settings file:

   ```bash
   cd apps/web
   cp .env.example .env.local
   ```

   In the Windows command prompt use `copy` instead of `cp`.
2. Fill in the three Supabase values, `DISCORD_GUILD_ID`, and the name and address of your server. [configuration.md](configuration.md) explains each one.
3. Start it:

   ```bash
   npm install
   npm run dev
   ```

4. Open <http://localhost:3000> and sign in with Discord. The site then asks for a link code. That comes in step 6.

### Make yourself an admin

1. Create a role in your Discord server, for example "Web Admin", and give it to yourself. Copy its ID.
2. In the Supabase SQL Editor:

   ```sql
   update private.app_config set value = 'YOUR_ROLE_ID' where key = 'admin_discord_role_id';
   ```

3. Sign out of the website and in again. Roles are only read when you sign in. After you have linked your character (step 6) you will see **Admin** in the menu.

### Put it online

**Vercel:** import the repository, set **Root Directory** to `apps/web`, and add the same variables. Set `NEXT_PUBLIC_SITE_URL` to the final address.

**Your own machine:**

```bash
npm ci
npm run build
npm start
```

This listens on port 3000. Put a web server such as Caddy or nginx in front of it for HTTPS. It must pass on the `Host` and `X-Forwarded-Proto` headers and set `X-Real-IP` itself.

## Step 4: Mods

[mods.md](mods.md) explains what each mod does and which other mods they work with.

Players need these mods too, not only the server. The normal way is your own Workshop item:

1. On your computer make this folder, and copy the four mod folders from `mods` into it:

   ```
   Zomboid/Workshop/MyServerWeb/
     preview.png                 256 x 256 picture
     Contents/mods/
       AccountLinking/
       ItemLookup/
       ItemProcessor/
       StatsCollector/
   ```

2. In the game's main menu choose **Workshop** > Create and update items, pick the folder and upload. Set it to Unlisted if you do not want others to find it. You get a **Workshop ID**.
3. In your server's `.ini` file add the Workshop ID and the mod IDs to what is already there:

   ```ini
   WorkshopItems=YOUR_WORKSHOP_ID
   Mods=POTD_AccountLinking;POTD_StatsCollector;POTD_ItemProcessor;POTD_ItemLookup
   ```

4. Restart the game server and join once. After about ten in-game minutes the server should have a file `Zomboid/Lua/StatsCollector/players/<name>/<name>.json`. If it does, the mods work.

## Step 5: Bridge

On the game server machine:

1. Get the code there too, then:

   ```bash
   cd potd-web-framework/apps/bridge
   npm ci
   cp .env.example .env
   ```

2. Fill in `.env`. `PZ_SERVER_PATH` is the `Lua` folder inside the server's `Zomboid` folder.
3. Start it as **the same user that runs the game server**, so that both can change the files:

   ```bash
   npm start
   ```

   Leave it running for now. Type `help` to see its commands.

## Step 6: Link your character

1. Join your server. Right-click the ground and choose **Link Website Account**. The game shows a code.
2. On the website sign in and type the code. It works for 15 minutes.
3. The bridge window shows the link, and within a minute your character says "Account Linked Successfully!".
4. Your stats appear on your profile page at the next update, which is every ten in-game minutes.

**That is the whole chain working.** If something is missing, see [bridge.md](bridge.md#if-something-does-not-work).

## Step 7: Keep the bridge running

### Linux

Create `/etc/systemd/system/potd-bridge.service`. Change the user and the folder:

```ini
[Unit]
Description=POTD bridge
After=network-online.target
Wants=network-online.target

[Service]
User=pzserver
WorkingDirectory=/home/pzserver/potd-web-framework/apps/bridge
ExecStart=/usr/bin/node src/index.js
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

`which node` shows the right path for `ExecStart`. Then:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now potd-bridge
journalctl -u potd-bridge -f
```

### Windows

Use [NSSM](https://nssm.cc), a small program that turns any program into a service. In a terminal opened as administrator:

```powershell
nssm install potd-bridge "C:\Program Files\nodejs\node.exe" "src\index.js"
nssm set potd-bridge AppDirectory "C:\potd-web-framework\apps\bridge"
nssm set potd-bridge AppStdout "C:\potd-web-framework\apps\bridge\bridge.log"
nssm set potd-bridge AppStderr "C:\potd-web-framework\apps\bridge\bridge.log"
nssm start potd-bridge
```

If the game server runs under your own account, open `nssm edit potd-bridge` > Log on and choose that account.

A service has no window to type commands in. To use them, stop the service and run `npm start` by hand.

## Step 8: Store (optional)

1. Create a store at [Tebex](https://www.tebex.io) and add packages.
2. Fill in the three `TEBEX_` variables, the currency and `NEXT_PUBLIC_SITE_URL`, then build the website again.
3. In the Tebex panel add a webhook to `https://YOUR_WEBSITE/api/tebex/webhook` for the event `payment.completed`. Tebex checks the address straight away.
4. On the website, in Admin > Tebex, choose what each package gives. **A package is only shown in the store after you have done this.**
5. Add milestones there. A player becomes a donor with the first milestone that is at least `NEXT_PUBLIC_DONOR_THRESHOLD`.
6. Rewrite the text in `store-welcome-dialog.tsx`. It describes the original server's rewards.

To test without paying, run the website on your computer with any `TEBEX_WEBHOOK_SECRET` and send it a made-up payment. Use a test database, because this adds a real row:

```bash
node --env-file=.env.local scripts/simulate-tebex-webhook.mjs PLAYER_NAME PACKAGE_ID 500
```

Check the [rules for making money with Project Zomboid servers](https://projectzomboid.com/blog/support/terms-conditions/) before you sell anything.
