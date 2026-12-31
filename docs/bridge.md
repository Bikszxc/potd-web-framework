# Bridge

A small Node.js program that runs next to the game server. It watches the files that the mods write and copies them to Supabase. It also listens for new rewards in Supabase and writes them to files that the game reads.

[setup.md](setup.md#step-5-bridge) explains how to install it. It needs Node.js 22 or newer.

## Commands

Type these in the bridge window. They work only when you started it by hand with `npm start`, not as a service.

| Command | What it does |
| --- | --- |
| `help` | Shows the list |
| `list` | Shows linked players |
| `force <player>` | Sends one player's stats now |
| `force-all` | Sends the stats of all linked players |
| `tebex-item <player> <item> [count]` | Gives an item, for example `tebex-item Rick Base.Axe 1` |
| `tebex-money <player> <amount>` | Gives money (needs BTSE Economy) |
| `tebex-role <player> <role>` | Gives a role (needs RoleDisplaySystem) |
| `tebex-weapon <player> <item> <Melee\|Ranged> <rarity> [index]` | Gives a modified weapon (needs Weapon Modifiers) |
| `process-item <item>` | Looks up an item's name and icon |
| `validate <player> <item> [count]` | Gives an item only if the player is online and has room |

Item names must be complete: `Base.Axe`, not `Axe`. Player names cannot contain spaces here.

## If something does not work

| Problem | What to check |
| --- | --- |
| "... is not set. Copy .env.example to .env" | The `.env` file is missing or not in `apps/bridge` |
| "PZ_SERVER_PATH does not exist" | It must be the `Lua` folder inside the server's `Zomboid` folder. Start the server once so that the folder exists |
| Link code is refused | Codes last 15 minutes. Did the bridge show the link request? If not, look for `POTD_LinkRequest.txt` in the `Lua` folder. If that is missing, the mod is not running |
| Linked, but no stats | Wait ten in-game minutes, or use `force <player>`. Look for files in `StatsCollector/players`. The bridge deletes each file after it has sent it, so an empty folder can be normal |
| Permission errors | The bridge and the game server must run as the same user |
| Rewards do not arrive | Is `tebex_incoming.txt` filling up? Then `ItemProcessor` is not running. If it is empty, the game took the reward: look in the server log for `[POTD ITEMPROCESSOR]` |
| "No answer from the game after 30s" | `ItemProcessor` is not running, or the server is paused because nobody is online |
| Nothing arrives from the website | Check the address and key. The bridge must be able to reach Supabase |

## Offline and restarts

Rows that were added while the bridge was off are picked up when it starts. The bridge marks each row as taken before it works on it, so a restart does not deliver twice.

If the bridge stops in the middle of a purchase, that row stays on `PROCESSING` in `marketplace_transactions` and an admin has to look at it: the money may already be gone. A pass item that was being checked is marked as failed, and the player can claim it again.

## The code

`src/bridge.js` starts everything. Each feature has its own file in `src/features`. The files and folders it uses are listed in `src/config.js`.

```bash
npm test                    # quick checks, needs nothing else
npm run test:integration    # needs a local Supabase, see database.md
```
