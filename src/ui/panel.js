import { config } from '../config.js';
import { idlePayload, playerPayload, stoppedPayload } from './playerView.js';

export function rememberPanel(player, message) {
  if (!message?.channelId || !message?.id) return;
  player.data.set('panel', { channelId: message.channelId, messageId: message.id });
}

export function panelPayload(player) {
  if (player.data.get('stopped')) return stoppedPayload('Sesi sudah dihentikan.');
  if (player.queue.current) return playerPayload(player);
  return idlePayload(player);
}

export async function replyWithPanel(message, player) {
  const sent = await message.reply(panelPayload(player));
  rememberPanel(player, sent);
  return sent;
}

export async function editPanel(client, ref, payload) {
  if (!ref?.channelId || !ref?.messageId) return null;
  try {
    const channel = await client.channels.fetch(ref.channelId).catch(() => null);
    if (!channel?.messages?.fetch) return null;
    const msg = await channel.messages.fetch(ref.messageId).catch(() => null);
    if (!msg) return null;
    return await msg.edit(payload);
  } catch (err) {
    if (!String(err?.code).includes('10008')) {
      console.warn(`[panel] edit gagal: ${err.message}`);
    }
    return null;
  }
}

export async function updatePanel(client, player) {
  const ref = player.data.get('panel');
  if (!ref) return null;
  if (player.data.get('stopped')) return null;
  const updated = await editPanel(client, ref, panelPayload(player));
  if (!updated && !player.data.get('stopped')) {
    // Message mungkin sudah dihapus; lepas referensi supaya ticker berhenti mencoba.
    const channel = await client.channels.fetch(ref.channelId).catch(() => null);
    const msg = channel?.messages?.fetch ? await channel.messages.fetch(ref.messageId).catch(() => null) : null;
    if (!msg) player.data.delete('panel');
  }
  return updated;
}

export function startPanelTicker(client) {
  if (client.__panelTimer) return;

  const schedule = () => {
    const interval = Math.max(2000, Number(config.playerUpdateMs) || 5000);
    client.__panelTimer = setTimeout(async () => {
      for (const player of client.kazagumo.players.values()) {
        if (!player.data.get('panel')) continue;
        updatePanel(client, player).catch(() => {});
      }
      // Dibaca ulang tiap siklus supaya perubahan PLAYER_UPDATE_MS dari dashboard langsung berlaku.
      schedule();
    }, interval);
    client.__panelTimer.unref?.();
  };

  schedule();
}
