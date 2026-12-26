import { define } from './registry.js';
import { requirePlayer } from '../ui/helpers.js';
import { queuePayload } from '../ui/queueView.js';

define({
  name: 'queue',
  aliases: ['q'],
  description: 'Lihat antrian lagu.',
  usage: '+queue [halaman]',
  category: 'musik',
  run: async ({ message, args, client }) => {
    const player = await requirePlayer(message, client);
    if (!player) return;
    const page = Math.max(0, (Number.parseInt(args[0], 10) || 1) - 1);
    return message.reply(queuePayload(player, page));
  },
});
