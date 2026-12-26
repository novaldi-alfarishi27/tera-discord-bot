import { define } from './registry.js';
import { requirePlayer, parseTime } from '../ui/helpers.js';
import { updatePanel } from '../ui/panel.js';

define({
  name: 'seek',
  description: 'Lompat ke detik tertentu.',
  usage: '+seek <detik|mm:ss>',
  category: 'musik',
  run: async ({ message, args, client }) => {
    const player = await requirePlayer(message, client);
    if (!player) return;
    const track = player.queue.current;
    if (!track) return message.reply('Tidak ada lagu.');
    if (!track.isSeekable) return message.reply('Lagu ini tidak bisa di-seek (stream).');
    const ms = parseTime(args[0]);
    if (isNaN(ms) || ms < 0) return message.reply('Format: +seek 90 atau +seek 1:30');
    if (track.length && ms > track.length) return message.reply('Melebihi durasi lagu.');
    await player.seek(ms);
    await updatePanel(client, player);
    return message.reply(`Seek ke **${args[0]}**.`);
  },
});
