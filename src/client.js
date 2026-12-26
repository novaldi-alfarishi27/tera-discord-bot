import { Client, GatewayIntentBits } from 'discord.js';
import { Kazagumo } from 'kazagumo';
import { Connectors } from 'shoukaku';
import { config } from './config.js';
import { monitorNodes, resolverFor } from './lavalink.js';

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
    config.nodes,
    {
      moveOnDisconnect: false,
      nodeResolver: resolverFor(config.nodes, config.balanced),
      resume: true,
      resumeTimeout: 30,
      reconnectTries: 1,
      reconnectInterval: 10,
      restTimeout: 15,
    }
  );

  client.stopMonitor = monitorNodes(client, config.nodes);
  client.__token = token;
  return client;
}
