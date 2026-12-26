import { registerAll } from './commands/index.js';
import { attachEvents } from './events/index.js';

export async function bootstrap(clients, prefix, registry = registerAll()) {
  for (const client of clients) {
    attachEvents(client, clients, prefix, registry);
  }

  await Promise.all(
    clients.map((client, index) =>
      client.login(client.__token).catch((err) => {
        console.error(`[login] Bot ${index + 1} gagal: ${err.message}`);
      })
    )
  );

  return registry;
}

export { registerAll };
