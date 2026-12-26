import { define } from './registry.js';
import { ensurePlayer } from '../ui/helpers.js';

define({
  name: 'join',
  description: 'Paksa bot join voice channel kamu.',
  usage: '+join',
  category: 'musik',
  run: async ({ message, client }) => {
    const player = await ensurePlayer(message, client);
    if (!player) return;
    return message.reply(`Join <#${player.voiceId}>.`);
  },
});
