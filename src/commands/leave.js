import { define } from './registry.js';
import { requireActivePlayer } from '../ui/helpers.js';
import { stopPlayer } from '../playback.js';
import { editPanel } from '../ui/panel.js';
import { stoppedPayload } from '../ui/playerView.js';

define({
  name: 'leave',
  aliases: ['dc', 'disconnect'],
  description: 'Keluarkan bot dari voice dan hapus player.',
  usage: '+leave',
  category: 'musik',
  run: async ({ message, client }) => {
    const player = await requireActivePlayer(message, client);
    if (!player) return;

    const ref = player.data.get('panel');
    await stopPlayer(player);
    if (ref) await editPanel(client, ref, stoppedPayload('Bot keluar dari voice channel.'));
    return message.reply('Keluar dari voice.');
  },
});
