# Build 42 notes

**This project does not run on Build 42.** This page is for people who want to try.

## What the original server did

POTD also had a Build 42 server, but without a VPS or dedicated machine. The bridge could not run next to the game, so this design no longer worked. For Build 42 the owner made:

- a smaller bridge that fetched the stats files from the rented server over **SFTP**. It handled stats only: no purchases, rewards or item checks
- a new version of the StatsCollector mod
- a new website

Those are separate projects and are not included here. Features that send something back to the game, such as rewards, depend on a bridge that can write files quickly on the server.

## Differences we ran into

| Build 41 | Build 42 |
| --- | --- |
| `getProfession()` | `getCharacterProfession()` |
| `getFileWriter` accepts any file extension | It only accepts some, such as `.txt`, `.log`, `.cfg` and `.ini`. Writing `.json` fails |

So a Build 42 version has to write its JSON to files that end in `.txt`, and the bridge has to look for those names.

There are certainly more. Build 42 has another mod folder layout and changed large parts of the game's code. Check every game function that the mods use, as well as the four mods from other people in [mods.md](mods.md).

## If you want to port it

1. Start with `AccountLinking`. It is small and tests the whole chain.
2. Then `StatsCollector`, with the new file names.
3. `ItemProcessor` last. It uses the inventory and other people's mods.

The database and the website do not depend on the game version. As long as the files follow [file-protocol.md](file-protocol.md), only the mods and the file names in `apps/bridge/src/config.js` and `stats.js` have to change.
