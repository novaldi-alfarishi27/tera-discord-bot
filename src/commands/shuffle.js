import { define } from './registry.js';
import { requirePlayer } from '../ui/helpers.js';

define({
  name: 'shuffle',
  aliases: ['acak'],
  description: 'Acak antrian lagu.',
  usage: '+shuffle',
  category: 'musik',
  run: async ({ message, client }) => {
    const player = await requirePlayer(message, client);
    if (!player) return;
    if (player.queue.size < 2) return message.reply('Antrian terlalu sedikit.');
    player.queue.shuffle();
    return message.reply(`Antrian diacak (${player.queue.size} lagu).`);
  },
});
