import { define } from './registry.js';
import { requireActivePlayer } from '../ui/helpers.js';
import { stopPlayer } from '../playback.js';
import { editPanel } from '../ui/panel.js';
import { stoppedPayload } from '../ui/playerView.js';

define({
  name: 'stop',
  description: 'Hentikan musik, matikan autoplay, dan keluar dari voice.',
  usage: '+stop',
  category: 'musik',
  run: async ({ message, client }) => {
    const player = await requireActivePlayer(message, client);
    if (!player) return;

    const ref = player.data.get('panel');
    await stopPlayer(player);
    if (ref) await editPanel(client, ref, stoppedPayload('Playback dihentikan dan bot keluar dari voice channel.'));
    return message.reply('Playback dihentikan. Autoplay dimatikan untuk sesi ini.');
  },
});
