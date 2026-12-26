import { define } from './registry.js';
import { requirePlayer } from '../ui/helpers.js';

define({
  name: 'skip',
  aliases: ['s', 'next'],
  description: 'Lewati lagu sekarang.',
  usage: '+skip',
  category: 'musik',
  run: async ({ message, client }) => {
    const player = await requirePlayer(message, client);
    if (!player) return;
    if (!player.queue.current) return message.reply('Tidak ada lagu.');
    const title = player.queue.current.title;
    if (player.paused) player.pause(false);
    player.skip();
    return message.reply(`Skipped **${title}**.`);
  },
});
