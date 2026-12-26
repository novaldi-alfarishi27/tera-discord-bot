import { Client, GatewayIntentBits } from 'discord.js';
import { Kazagumo } from 'kazagumo';
import { Connectors } from 'shoukaku';
import { config } from './config.js';

export function buildClient(token) {
  const client = new Client({
    allowedMentions: { parse: [], repliedUser: false },
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildVoiceStates,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
    ],
  });

  client.kazagumo = new Kazagumo(
    {
      defaultSearchEngine: 'youtube',
      send: (guildId, payload) => {
        const guild = client.guilds.cache.get(guildId);
        guild?.shard?.send(payload);
      },
    },
    new Connectors.DiscordJS(client),
    [
      {
        name: config.lavalink.name,
        url: config.lavalink.url,
        auth: config.lavalink.auth,
        secure: config.lavalink.secure,
      },
    ],
    {
      moveOnDisconnect: false,
      resume: true,
      resumeTimeout: 30,
      reconnectTries: 3,
      restTimeout: 15,
    }
  );

  client.__token = token;
  return client;
}
