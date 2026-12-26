import { ActivityType } from 'discord.js';
import { config } from '../config.js';

export function applyPresence(client) {
  if (!client?.user) return;
  try {
    client.user.setPresence({
      activities: [{ name: config.activity, type: ActivityType.Listening }],
    });
  } catch {}
}

export function attachReady(client) {
  client.once('clientReady', () => {
    applyPresence(client);
    console.log(`[ready] ${client.user.tag} | guilds=${client.guilds.cache.size}`);
  });
}
