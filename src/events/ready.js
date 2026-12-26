import { ActivityType } from 'discord.js';
import { config } from '../config.js';

export function attachReady(client) {
  client.once('clientReady', () => {
    try {
      client.user?.setPresence({
        activities: [{ name: config.activity, type: ActivityType.Listening }],
      });
    } catch {}
    console.log(`[ready] ${client.user.tag} | guilds=${client.guilds.cache.size}`);
  });
}
