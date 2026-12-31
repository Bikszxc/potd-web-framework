# Architecture

There are four parts:

| Part | Runs on | Job |
| --- | --- | --- |
| Lua mods | Game server and players' games | Collect stats, hand out rewards. Read and write files |
| Bridge | Same machine as the game server | Copies between the files and the database |
| Supabase | Hosted by Supabase, or by you | Database, sign-in, image storage, live updates |
| Website | Any Node.js host | What players and admins see |

The website and the game never talk to each other directly. Everything goes through the database and the bridge. If the bridge is off, the website keeps working, but stats stop updating. Rewards wait in the database and are delivered when the bridge is back.

## How the pieces connect

| What happens | Mod | File | Bridge | Database |
| --- | --- | --- | --- | --- |
| A player asks for a link code | AccountLinking | `POTD_LinkRequest.txt` → | `link-requests.js` | `pending_links` |
| The game learns who is linked | AccountLinking | `POTD_LinkedUsers.txt` ← | `linked-users.js` | `profiles` |
| Stats update | StatsCollector | `StatsCollector/players/…json` → | `stats.js` | `player_stats` |
| Money balance update | BTSE Economy (not included) | `parp_bank/vault/…txt` → | `vault.js` | `profiles.pulps` |
| Store and pass rewards | ItemProcessor | `tebex_incoming.txt` ← | `game-inbox.js` | `tebex_queue` |
| Cosmetics purchase | BTSE Economy (not included) | `parp_bank/vault/…txt` ↔ | `marketplace.js` | `marketplace_transactions` |
| Is there room for this item? | ItemProcessor | `PlayerValidator/*.json` ↔ | `delivery-validator.js` | `item_delivery_queue` |
| Item name and icon | ItemLookup | `ItemLookup/*` ↔ | `item-lookup.js` | `item_processing_queue`, `pz_items` |

An arrow to the right means the game writes the file. The formats are in [file-protocol.md](file-protocol.md).

## Three examples

### Linking an account

```mermaid
sequenceDiagram
  participant P as Player
  participant G as Game (AccountLinking)
  participant B as Bridge
  participant D as Database
  participant W as Website
  P->>G: Right-click, "Link Website Account"
  G->>P: Shows a code, for example K7PQ2M
  G->>B: Writes the code to a file
  B->>D: Saves the code
  P->>W: Types the code on the website
  W->>D: claim_link_code()
  D-->>W: Linked
  D-->>B: Profile changed
  B->>G: Adds the player to the linked list
```

A code works once and for 15 minutes. After 10 wrong codes in 15 minutes a user has to wait.

### Buying a cosmetic

1. The website checks that the player is linked, is a donor and does not own the item. It then adds a row to `marketplace_transactions`. The database fills in the real price.
2. The bridge claims the row, takes the money from the player's bank file, and gives the item on the website.
3. The website waits up to 5 seconds for the result.

### Claiming a pass item

1. The website checks XP and the premium track, then adds a row to `item_delivery_queue`.
2. The bridge asks the game if the player is online and has room.
3. If so, one database function queues the item and records the claim together. If not, the player sees why. With a full inventory they can choose to have it dropped on the ground.

## Who is trusted

- **Browsers are not trusted.** Row level security in the database decides what each user can read and write. Next.js Server Actions can be called by anyone, so every admin action starts with `requireAdmin()` (`apps/web/lib/admin.ts`).
- **The bridge and the website's server are trusted.** They hold the Supabase service role key, which skips all rules. Keep it on those two machines.
- **The game client is only partly trusted.** Stats are counted in the player's game, so a cheater can fake their own stats, but not someone else's. See [known-issues.md](known-issues.md).

The admin role is stored in one place, the database. Both the website and the security rules read it from there.
