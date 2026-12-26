import { config, assertConfig } from './config.js';
import { loadRuntimeConfig } from './runtimeConfig.js';
import { buildClient } from './client.js';
import { bootstrap, registerAll } from './bootstrap.js';
import { startDashboardServer } from './dashboardServer.js';

loadRuntimeConfig();
assertConfig();

if (config.tokens.length === 0) {
  throw new Error('TOKENS kosong');
}

const clients = config.tokens.map((token) => buildClient(token));
const registry = registerAll();

console.log(`[boot] ${clients.length} client | lavalink=${config.lavalink.url} | prefix=${config.prefix}`);

const dashboardServer = startDashboardServer({ clients, registry });

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    console.log(`[shutdown] ${signal}`);
    try {
      dashboardServer?.close();
    } catch {}
    for (const c of clients) c.destroy().catch(() => {});
    process.exit(0);
  });
}

process.on('unhandledRejection', (err) => console.error('[unhandledRejection]', err));
process.on('uncaughtException', (err) => console.error('[uncaughtException]', err));

await bootstrap(clients, () => config.prefix, registry);
