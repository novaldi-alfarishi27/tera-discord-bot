import { define } from './registry.js';
import { config } from '../config.js';
import { helpPayload, helpDetailPayload } from '../ui/helpView.js';

define({
  name: 'help',
  aliases: ['h', 'commands'],
  description: 'Tampilkan menu bantuan dan daftar command.',
  usage: '+help [command]',
  category: 'umum',
  run: async ({ message, args, client, commands }) => {
    const query = args[0];
    if (query) {
      const command = commands.resolve(query) ?? commands.all().find((cmd) => cmd.name === query.toLowerCase());
      if (!command) return message.reply(`Command \`${query}\` tidak ditemukan.`);
      return message.reply(
        helpDetailPayload({ client, command, prefix: config.prefix })
      );
    }

    return message.reply(
      helpPayload({ client, registry: commands, prefix: config.prefix })
    );
  },
});
