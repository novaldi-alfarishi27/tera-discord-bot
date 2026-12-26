import { define } from './registry.js';
import { requirePlayer } from '../ui/helpers.js';
import { replyWithPanel } from '../ui/panel.js';

define({
  name: 'nowplaying',
  aliases: ['np', 'current'],
  description: 'Info lagu yang sedang diputar.',
  usage: '+nowplaying',
  category: 'musik',
  run: async ({ message, client }) => {
    const player = await requirePlayer(message, client);
    if (!player) return;
    if (!player.queue.current) return message.reply('Tidak ada lagu diputar.');
    return replyWithPanel(message, player);
  },
});
