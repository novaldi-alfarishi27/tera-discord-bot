import { handlePlayerEmpty, isAutoplayOn, recordTrack } from '../playback.js';
import { updatePanel } from '../ui/panel.js';

export function attachKazagumo(client) {
  const k = client.kazagumo;

  k.on('playerStart', (player, track) => {
    recordTrack(player, track);
    player.data.set('autoplayBusy', false);
    console.log(`[play] ${client.user?.tag ?? 'bot'} guild=${player.guildId} ${track?.title ?? '-'}`);
    updatePanel(client, player).catch(() => {});
  });

  k.on('playerEmpty', (player) => {
    if (player.data.get('stopped')) return;

    const shouldAutoplay = isAutoplayOn(player);
    const task = shouldAutoplay
      ? handlePlayerEmpty(client, player)
      : Promise.resolve(false);

    // handlePlayerEmpty() sets the busy flag synchronously before its first await.
    updatePanel(client, player).catch(() => {});
    task
      .catch((err) => console.error(`[autoplay] event gagal: ${err.message}`))
      .finally(() => updatePanel(client, player).catch(() => {}));
  });

  k.on('playerResolveError', (player, track, message) => {
    console.warn(`[resolve] guild=${player.guildId} ${track?.title ?? '-'} ${message ?? ''}`);
  });

  k.on('playerException', (player, data) => {
    console.error(
      `[exception] guild=${player.guildId} ${data?.exception?.message ?? data?.error ?? JSON.stringify(data)}`
    );
  });

  k.on('playerStuck', (player) => {
    console.warn(`[stuck] guild=${player.guildId}, skip`);
    try {
      player.skip();
    } catch {}
  });

  k.on('playerClosed', (player, data) => {
    console.warn(`[closed] guild=${player.guildId} code=${data?.code ?? '-'}`);
  });
}
