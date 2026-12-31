// Commands typed into the bridge's terminal.
import readline from 'node:readline';

const HELP = `[CMD] Commands:
   force <user>                                       Sync one player's stats
   force-all                                          Sync every linked player's stats
   list                                               Show linked players
   tebex-item <user> <item> [count]                   Give an item (alias: tebex-test)
   tebex-role <user> <role>                           Give a role
   tebex-money <user> <amount>                        Give money
   tebex-weapon <user> <item> <type> <rarity> [index] Give a modified weapon
   process-item <item>                                Look up an item, e.g. Base.Axe
   validate <user> <item> [count]                     Deliver an item if the player has room`;

export function createCommands({ supabase, linkedUsers, stats, inbox }) {
  const usage = (text) => console.log(`[CMD] Usage: ${text}`);
  const queue = async (table, row) => {
    const { data, error } = await supabase.from(table).insert(row).select('id').single();
    if (error) console.error(`[CMD] Failed to queue: ${error.message}`);
    else console.log(`[CMD] Queued as ${data.id}`);
  };
  const giveItem = (user, item, count = 1) => (user && item
    ? inbox.send('ITEM', user, `${item},${count}`) : usage('tebex-item <user> <item> [count]'));

  return {
    help: () => console.log(HELP),
    async force(user) {
      if (!user) return usage('force <user>');
      await linkedUsers.refresh();
      if (!await stats.sync(user)) console.log(`[CMD] No stats file found for ${user}`);
    },
    async 'force-all'() {
      await linkedUsers.refresh();
      for (const user of linkedUsers.list()) await stats.sync(user);
      console.log('[CMD] Global sync complete.');
    },
    list: () => console.log(`[CMD] ${linkedUsers.list().length} linked: ${linkedUsers.list().join(', ')}`),
    'tebex-item': giveItem,
    'tebex-test': giveItem,
    'tebex-role': (user, role) => (user && role
      ? inbox.send('ROLE', user, role) : usage('tebex-role <user> <role>')),
    'tebex-money': (user, amount) => (user && amount
      ? inbox.send('MONEY', user, amount) : usage('tebex-money <user> <amount>')),
    'tebex-weapon': (user, item, type, rarity, index = '1') => (user && item && type && rarity
      ? inbox.send('WEAPON', user, `${item},${type},${rarity},${index}`)
      : usage('tebex-weapon <user> <item> <Melee|Ranged> <rarity> [index]')),
    'process-item': (item) => (item
      ? queue('item_processing_queue', { item_id: item }) : usage('process-item <item>')),
    validate: (user, item, count) => (user && item
      ? queue('item_delivery_queue', { pz_username: user, item_id: item, item_count: parseInt(count, 10) || 1, source: 'console' })
      : usage('validate <user> <item> [count]')),
  };
}

export function startConsole(commands) {
  const rl = readline.createInterface({ input: process.stdin });
  rl.on('line', async (line) => {
    const [name, ...args] = line.trim().split(/\s+/);
    if (!name) return;
    const command = Object.hasOwn(commands, name.toLowerCase()) ? commands[name.toLowerCase()] : null;
    if (!command) return console.log(`[CMD] Unknown command "${name}". Type "help".`);
    try {
      await command(...args);
    } catch (err) {
      console.error(`[CMD ERROR] ${err.message}`);
    }
  });
  commands.help();
}
