import path from 'node:path';

// Every path the bridge touches is derived from PZ_SERVER_PATH, the server's Zomboid/Lua folder.
export function createConfig(env) {
  for (const name of ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'PZ_SERVER_PATH']) {
    if (!env[name]) throw new Error(`${name} is not set. Copy .env.example to .env and fill it in.`);
  }
  const root = path.resolve(env.PZ_SERVER_PATH);
  return {
    supabaseUrl: env.SUPABASE_URL,
    supabaseKey: env.SUPABASE_SERVICE_ROLE_KEY,
    root,
    workshopDir: env.STEAM_WORKSHOP_PATH || '',

    linkRequests: path.join(root, 'POTD_LinkRequest.txt'),
    linkedUsers: path.join(root, 'POTD_LinkedUsers.txt'),
    statsDir: path.join(root, 'StatsCollector', 'players'),
    inbox: path.join(root, 'tebex_incoming.txt'),
    vaultDir: path.join(root, 'parp_bank', 'vault'),

    itemLookupDir: path.join(root, 'ItemLookup'),
    itemLookupRequest: path.join(root, 'ItemLookup', 'request.txt'),
    itemLookupResponse: path.join(root, 'ItemLookup', 'response.json'),

    validatorDir: path.join(root, 'PlayerValidator'),
    validatorRequest: path.join(root, 'PlayerValidator', 'request.json'),
    validatorResponse: path.join(root, 'PlayerValidator', 'response.json'),
  };
}
