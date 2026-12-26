import { define } from './registry.js';
import { requireActivePlayer } from '../ui/helpers.js';
import { handlePlayerEmpty, isAutoplayOn, setAutoplay } from '../playback.js';
import { updatePanel } from '../ui/panel.js';

define({
  name: 'autoplay',
  aliases: ['ap'],
  description: 'Nyalakan atau matikan autoplay.',
  usage: '+autoplay [on|off|toggle]',
  category: 'musik',
  run: async ({ message, args, client }) => {
    const player = await requireActivePlayer(message, client);
    if (!player) return;

    const mode = args[0]?.toLowerCase();
    if (mode && !['on', 'off', 'toggle', 'true', 'false'].includes(mode)) {
      return message.reply('Format: `+autoplay on`, `+autoplay off`, atau `+autoplay`.');
    }

    const current = isAutoplayOn(player);
    const next = !mode || mode === 'toggle'
      ? !current
      : ['on', 'true'].includes(mode);

    setAutoplay(player, next);

    if (next && !player.queue.current && player.queue.size === 0) {
      handlePlayerEmpty(client, player).catch((err) => {
        console.error(`[autoplay] command gagal: ${err.message}`);
      });
    }

    await updatePanel(client, player);
    return message.reply(`Autoplay: **${next ? 'On' : 'Off'}**.`);
  },
});
