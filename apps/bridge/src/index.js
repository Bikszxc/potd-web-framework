import 'dotenv/config';
import { startBridge } from './bridge.js';
import { createConfig } from './config.js';
import { createCommands, startConsole } from './console.js';

try {
  const config = createConfig(process.env);
  console.log(`[BRIDGE] Game files: ${config.root}`);
  const bridge = await startBridge(config);
  startConsole(createCommands(bridge));
  console.log('[BRIDGE] Ready.');

  const shutdown = () => bridge.stop().finally(() => process.exit(0));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
} catch (err) {
  console.error(`[BRIDGE] ${err.message}`);
  process.exit(1);
}
