import { config, assertConfig } from './config.js';
import { buildClient } from './client.js';
import { bootstrap } from './bootstrap.js';

assertConfig();

if (config.tokens.length === 0) {
  throw new Error('TOKENS kosong');
}

const clients = config.tokens.map((token) => buildClient(token));

console.log(`[boot] ${clients.length} client | lavalink=${config.lavalink.url} | prefix=${config.prefix}`);

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    console.log(`[shutdown] ${signal}`);
    for (const c of clients) c.destroy().catch(() => {});
    process.exit(0);
  });
}

process.on('unhandledRejection', (err) => console.error('[unhandledRejection]', err));
process.on('uncaughtException', (err) => console.error('[uncaughtException]', err));

await bootstrap(clients, config.prefix);
