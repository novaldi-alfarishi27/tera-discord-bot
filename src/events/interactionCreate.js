import { MessageFlags } from 'discord.js';
import { config } from '../config.js';
import {
  handlePlayerEmpty,
  isAutoplayOn,
  setAutoplay,
  stopPlayer,
} from '../playback.js';
import { panelPayload } from '../ui/panel.js';
import { queuePayload, queueUpdatePayload, queueClosedPayload } from '../ui/queueView.js';
import { helpPayload } from '../ui/helpView.js';
import { stoppedPayload } from '../ui/playerView.js';

const FILTER_CYCLE = ['off', 'bassboost', 'nightcore'];
const BASSBOOST_BANDS = [
  { band: 0, gain: 0.25 },
  { band: 1, gain: 0.2 },
  { band: 2, gain: 0.15 },
  { band: 3, gain: 0.1 },
  { band: 4, gain: 0.05 },
];
const VOLUME_STEPS = [0, 25, 50, 75, 100, 125, 150, 175, 200];

function replyEphemeral(interaction, content) {
  const payload = { content, flags: MessageFlags.Ephemeral };
  if (interaction.deferred || interaction.replied) return interaction.followUp(payload);
  return interaction.reply(payload);
}

function getPlayer(client, guildId) {
  const player = client.kazagumo.players.get(guildId);
  if (!player || player.data.get('stopped')) return null;
  return player;
}

async function toggleFilter(player) {
  const current = player.data.get('filter') || 'off';
  const next = FILTER_CYCLE[(FILTER_CYCLE.indexOf(current) + 1) % FILTER_CYCLE.length];

  if (next === 'off') {
    await player.shoukaku.clearFilters();
  } else if (next === 'bassboost') {
    await player.shoukaku.setFilters({ equalizer: BASSBOOST_BANDS });
  } else {
    await player.shoukaku.clearFilters();
    await player.shoukaku.setFilters({ timescale: { speed: 1.2, pitch: 1.2, rate: 1 } });
  }

  player.data.set('filter', next);
  return next;
}

async function fetchLyrics(track) {
  if (!track?.author || !track?.title) return null;
  const title = String(track.title).replace(/\(.*?\)|\[.*?\]/g, '').trim();
  const author = String(track.author).trim();
  if (!title || !author) return null;

  const url = `https://api.lyrics.ovh/v1/${encodeURIComponent(author)}/${encodeURIComponent(title)}`;
  const res = await fetch(url, {
    signal: AbortSignal.timeout(6000),
    headers: { 'user-agent': 'discord-music-bot/1.0' },
  });
  if (!res.ok) return null;
  const data = await res.json();
  const lyrics = typeof data?.lyrics === 'string' ? data.lyrics.trim() : '';
  return lyrics || null;
}

async function handleHelpSelect(interaction, client, registry) {
  const selectedCategory = interaction.values?.[0] ?? null;
  return interaction.update(
    helpPayload({
      client,
      registry,
      prefix: config.prefix,
      selectedCategory,
    })
  );
}

async function handleQueueButton(interaction, client, action, pageRaw) {
  if (action === 'close') {
    return interaction.update(queueClosedPayload());
  }

  const player = getPlayer(client, interaction.guildId);
  if (!player) return replyEphemeral(interaction, 'Player tidak aktif di server ini.');

  const page = Number.parseInt(pageRaw, 10) || 0;
  const target = action === 'prev' ? Math.max(0, page - 1) : page + 1;
  return interaction.update(queueUpdatePayload(player, target));
}

async function handlePlayerButton(interaction, client, action, player) {
  switch (action) {
    case 'pause': {
      player.pause(!player.paused);
      return interaction.update(panelPayload(player));
    }

    case 'loop': {
      const next = player.loop === 'none' ? 'track' : player.loop === 'track' ? 'queue' : 'none';
      player.setLoop(next);
      return interaction.update(panelPayload(player));
    }

    case 'autoplay': {
      const next = !isAutoplayOn(player);
      setAutoplay(player, next);
      if (next && !player.queue.current && player.queue.size === 0) {
        handlePlayerEmpty(client, player).catch((err) => {
          console.error(`[autoplay] button gagal: ${err.message}`);
        });
      }
      return interaction.update(panelPayload(player));
    }

    case 'volume': {
      const current = Number(player.volume) || 0;
      const next = VOLUME_STEPS.find((step) => step > current) ?? VOLUME_STEPS[0];
      await player.setVolume(next);
      return interaction.update(panelPayload(player));
    }

    case 'skip': {
      await interaction.deferUpdate();
      if (player.paused) player.pause(false);
      player.skip();
      return;
    }

    case 'previous': {
      const prev = player.getPrevious(true);
      if (!prev) return replyEphemeral(interaction, 'Tidak ada lagu sebelumnya.');
      await interaction.deferUpdate();
      if (player.paused) player.pause(false);
      player.queue.unshift(prev);
      if (!player.queue.current) {
        await player.play();
      } else {
        player.skip();
      }
      return;
    }

    case 'shuffle': {
      if (player.queue.size < 2) return replyEphemeral(interaction, 'Antrian terlalu sedikit untuk diacak.');
      player.queue.shuffle();
      return replyEphemeral(interaction, `Antrian diacak (${player.queue.size} lagu).`);
    }

    case 'queue':
      return interaction.reply(queuePayload(player, 0, true));

    case 'lyrics': {
      const track = player.queue.current;
      if (!track) return replyEphemeral(interaction, 'Tidak ada lagu yang diputar.');
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      let lyrics = null;
      try {
        lyrics = await fetchLyrics(track);
      } catch (err) {
        console.warn(`[lyrics] ${err.message}`);
      }
      if (!lyrics) return interaction.editReply({ content: 'Lyrics tidak ditemukan untuk lagu ini.' });
      const text = `**Lyrics — ${track.author} - ${track.title}**\n\n${lyrics}`;
      return interaction.editReply({ content: text.slice(0, 1900) });
    }

    case 'filters': {
      if (!player.queue.current) return replyEphemeral(interaction, 'Tidak ada lagu yang diputar.');
      const active = await toggleFilter(player);
      const label = active === 'off' ? 'Off' : active === 'bassboost' ? 'Bassboost' : 'Nightcore';
      return replyEphemeral(interaction, `Filter: **${label}**.`);
    }

    case 'like':
      return replyEphemeral(
        interaction,
        'Fitur Like belum terhubung ke penyimpanan. Gunakan tombol Autoplay untuk melanjutkan lagu mirip.'
      );

    case 'stop': {
      await stopPlayer(player);
      return interaction.update(
        stoppedPayload('Playback dihentikan dan bot keluar dari voice channel.')
      );
    }

    case 'close': {
      const ref = player.data.get('panel');
      if (ref?.messageId === interaction.message.id) player.data.delete('panel');
      await interaction.deferUpdate();
      await interaction.message.delete().catch(() => {});
      return;
    }

    default:
      return replyEphemeral(interaction, 'Tombol tidak dikenali.');
  }
}

export function attachInteraction(client, registry) {
  client.on('interactionCreate', async (interaction) => {
    try {
      if (interaction.isStringSelectMenu()) {
        if (interaction.customId === 'help:category') {
          return await handleHelpSelect(interaction, client, registry);
        }
        return;
      }

      if (!interaction.isButton() || !interaction.guildId) return;

      const [scope, action, pageRaw] = interaction.customId.split(':');

      if (scope === 'queue') {
        return await handleQueueButton(interaction, client, action, pageRaw);
      }

      if (scope !== 'player') return;

      const player = getPlayer(client, interaction.guildId);
      if (!player) return replyEphemeral(interaction, 'Player tidak aktif di server ini.');

      return await handlePlayerButton(interaction, client, action, player);
    } catch (err) {
      console.error(`[interaction] ${err.stack ?? err.message}`);
      try {
        if (interaction.deferred || interaction.replied) {
          await interaction.followUp({ content: `Error: ${err.message}`, flags: MessageFlags.Ephemeral });
        } else {
          await interaction.reply({ content: `Error: ${err.message}`, flags: MessageFlags.Ephemeral });
        }
      } catch {}
    }
  });
}
