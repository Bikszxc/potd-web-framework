# Contributing

This is an archived project. Issues and pull requests may not get an answer. The best way to continue it is to make a fork.

If you do send a change:

1. Keep it small and explain what it is for.
2. Run the checks for the part you changed:

   | Part | Checks |
   | --- | --- |
   | `apps/web` | `npm test`, `npm run typecheck`, `npm run build` |
   | `apps/bridge` | `npm test` |
   | `supabase` | `npm test` in `supabase/tests` |
   | `mods` | `node mods/check-syntax.mjs`, and a try in the game |

   GitHub runs these too, together with tests against a real local Supabase.
3. A new admin Server Action must start with `await requireAdmin()`. Add it to the list in `apps/web/test/e2e.test.mjs`.
4. A new table needs row level security.
5. If you change a file that the game and the bridge share, update `docs/file-protocol.md`.
6. Never commit keys, `.env` files or data of real players.
