# Mods

Four small mods for Project Zomboid **Build 41** multiplayer. Players and the server both need them. [setup.md](setup.md#step-4-mods) explains how to install them.

> The files were checked for syntax errors only. This published version was **not tested inside the game**. It is based on the version that ran on the original server, with the changes listed at the end of this page.

| Folder | Mod ID | What it does |
| --- | --- | --- |
| `AccountLinking` | `POTD_AccountLinking` | Adds "Link Website Account" to the right-click menu and shows a code |
| `StatsCollector` | `POTD_StatsCollector` | Counts kills and activities, and writes each player's stats to a file |
| `ItemProcessor` | `POTD_ItemProcessor` | Hands out items, money, roles and weapons from the website. Also checks if a player has room for an item |
| `ItemLookup` | `POTD_ItemLookup` | Tells the bridge an item's name, type, weight and icon |

You can leave out a mod if you do not want its feature. Only `AccountLinking` is needed for everything else to be useful, because stats and rewards are for linked players only.

## Other mods it can work with

These were made by other people and are **not included**. None is required for linking and basic stats. Get them from the Steam Workshop and follow their own license.

| Mod | Used for | Without it |
| --- | --- | --- |
| **BTSE Economy** | In-game money. Balances are files that the bridge reads | No balances on the website. The cosmetics shop cannot take payment, `MONEY` rewards are lost and economy stats are 0 |
| **RoleDisplaySystem** | `ROLE` rewards, such as a donor title in the game | `ROLE` rewards are lost. The server log says "RoleDisplaySystem missing" |
| **Weapon Modifiers** | `WEAPON` rewards: weapons with a special modifier | Players get the plain weapon without the modifier |
| **Bandits** | Counts bandit kills | Bandit kills stay 0 |

"Lost" means that the reward is marked as delivered on the website although nothing arrived in the game. So only offer rewards for mods that you run.

For `ROLE`, the role must already exist in RoleDisplaySystem with exactly the same name.

To choose modified weapons as pass rewards, load that mod's list into the database first. See the comment at the top of `apps/web/scripts/import-weapon-modifiers.mjs`.

## What gets counted

- **Kills:** zombies, survivors, bandits, and some special zombie types
- **Activity:** distance, trees chopped, fish, foraging, crops, crafting, repairs, reading, and more
- **Character:** name, profession, traits, skills, favourite weapon, hours survived
- **Faction** and, with BTSE Economy, **money**
- **Steam ID and Steam name.** The website shows them. See [known-issues.md](known-issues.md#privacy)

Stats go to the server every ten in-game minutes, when the player dies, when the game saves and when they disconnect.

## Changes from the version that ran on the original server

- `StatsCollector` now takes the player's name from the connection. It used to believe the name that the player's game sent, so a modified game could overwrite another player's stats.
- The activity counters are sent in batches, which was the owner's newer, unreleased version.
- The texts of `AccountLinking` no longer mention the original server.

`StatsCollector` was written in TypeScript and turned into Lua, which is why some of its code looks unusual. The TypeScript source is not included.

## Check the files after a change

```bash
npm install --no-save luaparse
node mods/check-syntax.mjs
```
