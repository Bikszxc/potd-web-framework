# File protocol

These are all the files that the mods and the bridge share. You can replace either side with your own program, as long as it follows this page.

All paths are inside the server's `Zomboid/Lua` folder (`PZ_SERVER_PATH`). Files are UTF-8 text.

Player names and item names are used as file names and between `|` signs. The bridge refuses names that contain `/`, `\`, `|`, `:`, `..` or control characters, that start with a dot, or that begin or end with a space.

## `POTD_LinkRequest.txt`

Written by AccountLinking, read and emptied by the bridge.

One line for each request:

```
ts=1735689600;user=Rick;steam=76561190000000000;code=K7PQ2M
```

| Part | Meaning |
| --- | --- |
| `ts` | Time in seconds since 1970 |
| `user` | Player name |
| `steam` | Steam ID. The bridge does not use it |
| `code` | 6 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no I, O, 0 or 1) |

A player can ask again after 60 seconds.

## `POTD_LinkedUsers.txt`

Written by the bridge, read by AccountLinking every in-game minute.

One player name on each line:

```
Rick
Daryl
```

The game only adds names while it runs. Removing a name has effect after a server restart, and a character that is already marked as linked keeps that mark.

## `StatsCollector/players/<name>/<name>.json`

Written by StatsCollector. The bridge waits a second, sends the file to the database and **deletes it**. Files of players who are not linked are left alone.

```json
{
  "username": "Rick",
  "steam": { "steamid64": "76561190000000000", "steam_name": "Rick" },
  "character": { "name": "Rick Example", "profession": "policeofficer", "gender": "male", "favorite_weapon": "Axe" },
  "kills": { "zombies": 120, "survivors": 0, "bandits": 3, "sprinters": 0, "dogzed": 0, "zombombs": 0, "zombemics": 0, "leaperzed": 0 },
  "faction": { "name": "Alexandria", "tag": "ALX", "isOwner": true },
  "hours_survived": 42.5,
  "activity": { "distance_travelled": 15230, "trees_chopped": 12, "crops_harvested": { "total": 4 } },
  "traits": [],
  "skills": [],
  "economy": { "total": 1500, "prevTotal": 1200, "earned": 300 },
  "export_source": "client"
}
```

This is a shortened example. The website reads at least `username`, `kills`, `hours_survived`, `economy`, `character.name` and `faction`. Pass XP and weekly challenges can use any number in the file by its path, such as `activity.trees_chopped`. The name in `username` decides whose stats they are.

## `parp_bank/vault/<name>.txt`

Belongs to **BTSE Economy**. The bridge reads the balance and, for a cosmetics purchase, lowers it.

The bridge only looks for a line such as this one, and leaves the rest of the file as it is:

```
primary=1500
```

It must be a whole number.

## `tebex_incoming.txt`

Written by the bridge, one line at the end for each reward. ItemProcessor reads it about every 5 seconds (300 ticks) and empties it.

```
TYPE|PLAYER|DATA
```

| Type | Data | Example |
| --- | --- | --- |
| `ITEM` | `item,count` | `ITEM\|Rick\|Base.Axe,1` |
| `MONEY` | `amount`, or `currency,amount` | `MONEY\|Rick\|5000` |
| `ROLE` | Name of the role | `ROLE\|Rick\|Supporter` |
| `WEAPON` | `item,Melee or Ranged,rarity,number of the modifier` | `WEAPON\|Rick\|Base.Axe,Melee,rare,2` |

(In the file there is no `\` before the `|`.)

Items and weapons for a player who is offline are kept in the save and handed out when they join.

## `PlayerValidator/`

Asks the game if players are online and have room.

The bridge writes `request.json`, with one or more questions:

```json
[{ "request_id": "3f0c…", "username": "Rick", "item_id": "Base.Axe", "count": 1 }]
```

ItemProcessor empties that file, asks the players' games, and writes `response.json`:

```json
[{ "request_id": "3f0c…", "valid": false, "error": "INVENTORY_FULL" }]
```

| Error | Meaning | Set by |
| --- | --- | --- |
| `PLAYER_OFFLINE` | The player is not in the game | Game |
| `INVALID_ITEM` | The game does not know this item | Game |
| `INVALID_REQUEST` | Something is missing or not allowed | Game or bridge |
| `INVENTORY_FULL` | No room | Game |
| `CLIENT_TIMEOUT` | The player's game did not answer | Game |
| `BRIDGE_TIMEOUT` | The server did not answer in 30 seconds | Bridge |
| `BRIDGE_RESTARTED` | The bridge restarted during the check | Bridge |
| `NO_RESPONSE` | The answer did not mention this request | Bridge |
| `GRANT_ERROR` | The check was fine, but saving failed | Bridge |

There is only one question file at a time. The bridge collects requests for 2 seconds and waits for the answer before it sends more.

## `ItemLookup/`

Asks the game about one item at a time. The bridge writes the item name to `request.txt`:

```
Base.Axe
```

ItemLookup answers in `response.json`:

```json
{
  "item_id": "Base.Axe",
  "display_name": "Axe",
  "item_type": "Weapon",
  "weight": 3,
  "icon_name": "Axe",
  "categories": ["Axe"],
  "extra_data": { "max_damage": 2, "condition_max": 13 }
}
```

or, when it cannot find the item:

```json
{ "item_id": "Base.Nothing", "error": "Item not found in ScriptManager" }
```

`extra_data` depends on the type: weapons, food and clothing each have their own values. The bridge looks for the picture `Item_<icon_name>.png` in your Workshop folder and then on the PZ Wiki.
