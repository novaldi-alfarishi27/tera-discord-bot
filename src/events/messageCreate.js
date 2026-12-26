import { clientFor } from '../rotation.js';

export function attachMessageHandler(client, clients, prefix, registry) {
  client.on('messageCreate', async (message) => {
    if (!message.content || message.author.bot || !message.guild) return;
    if (!message.content.startsWith(prefix)) return;

    const owner = clientFor(clients, message.guild.id);
    if (owner && owner !== client) return;

    const [raw, ...args] = message.content.slice(prefix.length).trim().split(/\s+/);
    const cmd = registry.resolve(raw);
    if (!cmd) return;

    try {
      await cmd.run({ message, args, client, clients, commands: registry });
    } catch (err) {
      console.error(`[cmd:${cmd.name}] ${err.stack ?? err.message}`);
      message.reply(`Error: ${err.message}`).catch(() => {});
    }
  });
}
