import { define } from './registry.js';
import { requirePlayer } from '../ui/helpers.js';

define({
  name: 'previous',
  aliases: ['prev', 'back'],
  description: 'Putar ulang lagu sebelumnya.',
  usage: '+previous',
  category: 'musik',
  run: async ({ message, client }) => {
    const player = await requirePlayer(message, client);
    if (!player) return;
    const prev = player.getPrevious(true);
    if (!prev) return message.reply('Tidak ada lagu sebelumnya.');
    if (player.paused) player.pause(false);
    player.queue.unshift(prev);
    player.skip();
    return message.reply(`Kembali ke **${prev.title}**.`);
  },
});
