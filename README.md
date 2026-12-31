# POTD Web Framework

A community website that is connected to a **Project Zomboid Build 41** multiplayer server. Players link their character on the website and get profiles with live stats, leaderboards, faction pages, a season pass and a cosmetics shop that is paid with in-game money. Rewards and purchases on the website arrive in the game.

It ran the "Pinya of The Dead" (POTD) server. That server has closed, and the code is published so that others can use it, learn from it or take parts of it.

> [!WARNING]
> **Use this code as a reference only. It does not work out of the box.**
>
> - It was built for one server. Expect to set up several services and change code before it works for yours.
> - **It may contain bugs and security problems**, including ones that nobody has found yet. Some were fixed before publishing, but there was no professional security review. Check the code yourself before you use any of it with real players, real accounts or real money.
> - The published mods were not tested inside the game.
> - It is an archived Build 41 project. There is no support and no plan for updates, and it does not work on [Build 42](docs/b42-notes.md).
>
> Start with the [known issues](docs/known-issues.md).

## How it works

```mermaid
flowchart LR
  subgraph machine["Your game server machine"]
    game["Project Zomboid server<br/>+ the 4 Lua mods"]
    files[("Files in Zomboid/Lua")]
    bridge["Bridge<br/>(Node.js)"]
    game <--> files
    files <--> bridge
  end
  subgraph cloud["Hosted"]
    db[("Supabase<br/>database, sign-in, images")]
    web["Website<br/>(Next.js)"]
  end
  bridge <--> db
  web <--> db
  player(["Player's browser"]) --> web
  tebex["Tebex store<br/>(optional)"] --> web
```

Project Zomboid's Lua cannot talk to the internet. It can only read and write text files in one folder. So the mods write files, and a small program called the **bridge** passes them on to the database. Rewards go the other way.

**The bridge must run on the same machine as the game server.** You need a VPS, a dedicated machine or your own computer. Most rented game servers that only offer a control panel will not work.

## Features

- Discord sign-in, and linking a character with a code from the game
- Player profiles: kills, skills, traits, faction, money and activity
- Leaderboards with seasons, and faction pages
- Social feed with posts, comments, reactions and shares
- "Pineapple Pass": a season pass with free and premium rewards, XP from playing, and weekly challenges
- Cosmetics shop (avatar borders, profile banners) paid with in-game money
- Optional Tebex store with packages, milestones and donor ranks
- Admin panel for all of this

## Screenshots

These show the made-up test data from `supabase/seed.sql`.

| Leaderboards | Pineapple Pass |
| --- | --- |
| ![Leaderboard page with two test players, their kills, money, play time and score](docs/images/leaderboards.webp) | ![Season pass page with a reward that can be claimed and the time remaining](docs/images/pass.webp) |
| **Faction page** | **Admin panel** |
| ![Faction page with its leader, scores and message feed](docs/images/faction.webp) | ![Admin page for creating and managing season passes](docs/images/admin.webp) |

## What is in this repository

| Folder | What it is |
| --- | --- |
| [`apps/web`](apps/web) | The website (Next.js) |
| [`apps/bridge`](apps/bridge) | The bridge (Node.js) |
| [`mods`](mods) | The four Lua mods for Build 41 |
| [`supabase`](supabase) | Database tables, functions and security rules, made-up test data, tests |
| [`docs`](docs) | The documentation |

## Try the website on your computer

This is for looking around. It starts only the website, with made-up players. You do not need a game server, Discord or Tebex. You need [Node.js](https://nodejs.org) 22.18 or newer and [Docker](https://www.docker.com/products/docker-desktop/).

```bash
git clone https://github.com/Bikszxc/potd-web-framework.git
cd potd-web-framework
npx supabase start
```

The last command prints an API URL and keys. Put them in a new file, `apps/web/.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<the anon key>
SUPABASE_SERVICE_ROLE_KEY=<the service_role key>
ENABLE_DEV_LOGIN=true
```

```bash
cd apps/web
npm install
npm run dev
```

Open <http://localhost:3000/dev-login> and sign in as `alice@example.test` (a player) or `admin@example.test` (an admin).

## Documentation

If you want to build on this code, **[docs/setup.md](docs/setup.md)** describes how the parts are installed. It is not a guarantee that they will work on your server.

| Page | What it covers |
| --- | --- |
| [Setup](docs/setup.md) | How to install the parts |
| [Configuration](docs/configuration.md) | Every setting, and where to get its value |
| [Architecture](docs/architecture.md) | How the parts work together |
| [Mods](docs/mods.md) | The Lua mods and the other mods they can use |
| [Bridge](docs/bridge.md) | What the bridge does, its commands, and problems |
| [Database](docs/database.md) | Tables, functions, security rules and tests |
| [File protocol](docs/file-protocol.md) | The exact format of every file, for writing your own mod or bridge |
| [Known issues](docs/known-issues.md) | What does not work well |
| [Build 42 notes](docs/b42-notes.md) | Why this does not run on Build 42 |

## License

The code is under the [MIT license](LICENSE). Some files come from other projects and keep their own license, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

This project is not connected to The Indie Stone, Tebex, Discord or Supabase.
