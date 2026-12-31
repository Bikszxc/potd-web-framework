import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { startDeliveryValidator } from './features/delivery-validator.js';
import { createGameInbox } from './features/game-inbox.js';
import { startItemLookup } from './features/item-lookup.js';
import { createLinkedUsers } from './features/linked-users.js';
import { startLinkRequests } from './features/link-requests.js';
import { startMarketplace } from './features/marketplace.js';
import { createStats } from './features/stats.js';
import { createVault } from './features/vault.js';

// Starts every feature. Returns the shared pieces and a stop() function.
export async function startBridge(config, options = {}) {
  if (!fs.existsSync(config.root)) throw new Error(`PZ_SERVER_PATH does not exist: ${config.root}`);
  const supabase = createClient(config.supabaseUrl, config.supabaseKey, { auth: { persistSession: false } });
  const ctx = { config, supabase };
  ctx.linkedUsers = createLinkedUsers(ctx);
  ctx.stats = createStats(ctx);
  ctx.vault = createVault(ctx);
  ctx.inbox = createGameInbox(ctx);

  // Linked users load first: stats and balances are ignored for anyone not on that list.
  const stops = [await ctx.linkedUsers.start(async (username) => {
    await ctx.stats.sync(username);
    await ctx.vault.sync(username);
  })];
  stops.push(
    startLinkRequests(ctx),
    ctx.stats.start(),
    ctx.vault.start(),
    ctx.inbox.start(),
    startMarketplace(ctx),
    startItemLookup(ctx),
    startDeliveryValidator(ctx, options.validator),
  );

  return {
    ...ctx,
    async stop() {
      for (const stop of stops) await stop();
      await supabase.realtime.disconnect();
    },
  };
}
