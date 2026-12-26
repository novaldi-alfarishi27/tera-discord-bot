import { define } from './registry.js';
import { requirePlayer } from '../ui/helpers.js';
import { updatePanel } from '../ui/panel.js';

define({
  name: 'pause',
  description: 'Pause atau resume pemutaran.',
  usage: '+pause',
  category: 'musik',
  run: async ({ message, client }) => {
    const player = await requirePlayer(message, client);
    if (!player) return;
    player.pause(!player.paused);
    await updatePanel(client, player);
    return message.reply(player.paused ? 'Paused.' : 'Resumed.');
  },
});
