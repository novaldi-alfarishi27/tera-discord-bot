import { define } from './registry.js';
import { requirePlayer } from '../ui/helpers.js';
import { updatePanel } from '../ui/panel.js';

define({
  name: 'loop',
  aliases: ['repeat'],
  description: 'Mode loop: none/track/queue.',
  usage: '+loop [none|track|queue]',
  category: 'musik',
  run: async ({ message, args, client }) => {
    const player = await requirePlayer(message, client);
    if (!player) return;
    const mode = args[0]?.toLowerCase();
    if (!mode) {
      const next = player.loop === 'none' ? 'track' : player.loop === 'track' ? 'queue' : 'none';
      player.setLoop(next);
      await updatePanel(client, player);
      return message.reply(`Loop: **${next}**.`);
    }
    if (!['none', 'track', 'queue'].includes(mode)) return message.reply('Pilihan: none, track, queue.');
    player.setLoop(mode);
    await updatePanel(client, player);
    return message.reply(`Loop: **${mode}**.`);
  },
});
