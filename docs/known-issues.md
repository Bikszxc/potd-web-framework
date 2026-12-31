# Known issues

This is what we know does not work well. Nobody is working on it, but you are free to fix it.

## Not tested

- **The published mods were not run inside the game**, only checked for syntax errors. They are based on the version that ran on the original server.
- **Sprinter kills** may not be counted. The code asks the zombie for `speedType`, and we could not confirm that Build 41 gives an answer to Lua.
- Real Discord sign-in, real Tebex payments and hosted Supabase projects were not tested with this version. The tests use a local Supabase and made-up payments.

## Cheating

- **Stats come from the player's game.** Someone with a modified game can send false numbers for themselves. That affects leaderboards, pass XP and weekly challenges. They cannot change another player's stats. Do not give away anything valuable for stats alone.
- The answer to "is there room" also comes from the player's game. A false answer only affects their own items.

## Rewards and money

- **A reward can be lost in rare cases.** ItemProcessor reads `tebex_incoming.txt` and then empties it. A line that the bridge adds between those two moments disappears.
- The website marks a reward as delivered when the bridge has written it to the file. It does not know if the game handed it out, for example when BTSE Economy or RoleDisplaySystem is missing.
- **The bridge changes BTSE Economy's bank files directly.** If the game changes the same balance at that moment, one of the changes can be lost.
- If a purchase takes the money but cannot save the item, the player sees "Contact Admin". You have to fix that by hand.
- A milestone reward is given once per player and content. Two milestones with exactly the same reward give it only once.
- The store ignores the quantity in a Tebex payment, because its own checkout always sells one. Refunds and chargebacks are not handled.

## Privacy

- **Any visitor with the public key can read player stats, including Steam IDs and Steam names**, and the purchase history: player name, package and amount. The website itself shows part of this. Tell your players, or change the "Anyone can read" rules in `0003_security.sql`.
- The ping page asks the outside service ipapi.co for the visitor's provider and city. The site stores those two and a scrambled form of the IP address, not the address itself.

## Smaller things

- The website was made for one server. It cannot handle several.
- Player names with `/`, `\`, `|`, `:` or `..` do not work.
- A user can choose the `type` of their own post, so they can make a post look like another kind.
- `ItemProcessor/media/sound/sounds.txt.txt` probably never loads because of its name, so the sounds may be silent.
- The "Initialize" button on the landing page scrolls to a section that no longer exists. Use "Log In" at the top.
- Some lists read all rows, so they get slow or incomplete above 1,000 purchases.
- The code uses many loose types. `npm run lint` in `apps/web` reports several hundred problems from the original code.
- Next.js warns that `middleware.ts` should be renamed to `proxy.ts`. It still works in the version used here.
