import { attachMessageHandler } from './messageCreate.js';
import { attachReady } from './ready.js';
import { attachInteraction } from './interactionCreate.js';
import { attachKazagumo } from './kazagumo.js';
import { startPanelTicker } from '../ui/panel.js';

export function attachEvents(client, clients, prefix, registry) {
  attachReady(client);
  attachMessageHandler(client, clients, prefix, registry);
  attachInteraction(client, registry);
  attachKazagumo(client);
  startPanelTicker(client);
}
