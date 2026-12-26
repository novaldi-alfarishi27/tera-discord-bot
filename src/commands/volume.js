import { define } from './registry.js';
import { requirePlayer } from '../ui/helpers.js';
import { updatePanel } from '../ui/panel.js';

define({
  name: 'volume',
  aliases: ['vol'],
  description: 'Atur volume (0-200).',
  usage: '+volume <1-200>',
  category: 'musik',
  run: async ({ message, args, client }) => {
    const player = await requirePlayer(message, client);
    if (!player) return;
    const v = Number.parseInt(args[0], 10);
    if (!Number.isFinite(v) || v < 0 || v > 200) return message.reply('Volume harus angka 0-200.');
    await player.setVolume(v);
    await updatePanel(client, player);
    return message.reply(`Volume diatur ke **${v}%**.`);
  },
});
