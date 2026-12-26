import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  ThumbnailBuilder,
} from 'discord.js';
import { config, isHttpUrlValue } from '../config.js';
import { isAutoplayOn } from '../playback.js';
import { esc, fmt, loopLabel, progressBar, truncate, urlForMarkdown } from './format.js';

function label(key, fallback) {
  return truncate(config.buttons?.[key] || fallback, 80);
}

function button(customId, key, fallback, style = ButtonStyle.Secondary) {
  return new ButtonBuilder()
    .setCustomId(customId)
    .setLabel(label(key, fallback))
    .setStyle(style);
}

function transportRows(player) {
  const paused = Boolean(player.paused);

  const row1 = new ActionRowBuilder().addComponents(
    button('player:previous', 'previous', '⏮'),
    button('player:pause', paused ? 'resume' : 'pause', paused ? '▶' : '⏸', ButtonStyle.Primary),
    button('player:skip', 'skip', '⏭'),
    button('player:loop', 'loop', '🔁', player.loop !== 'none' ? ButtonStyle.Primary : ButtonStyle.Secondary),
    button('player:shuffle', 'shuffle', '🔀')
  );

  const row2 = new ActionRowBuilder().addComponents(
    button('player:queue', 'queue', 'Queue'),
    button('player:lyrics', 'lyrics', 'Lyrics'),
    button('player:filters', 'filters', 'Filters'),
    button('player:volume', 'volume', '🔊'),
    button('player:like', 'like', 'Like')
  );

  return [row1, row2, actionRow(player)];
}

function actionRow(player) {
  const autoplay = isAutoplayOn(player);
  return new ActionRowBuilder().addComponents(
    button('player:autoplay', 'autoplay', 'Autoplay', autoplay ? ButtonStyle.Primary : ButtonStyle.Secondary),
    button('player:stop', 'stop', 'Stop', ButtonStyle.Danger),
    button('player:close', 'close', 'Close')
  );
}

export function buildPlayerContainer(player) {
  const track = player.queue.current;
  if (!track) return buildIdleContainer(player);

  const container = new ContainerBuilder().setAccentColor(config.color);

  const title = esc(truncate(track.title ?? 'Unknown title', 90));
  const uri = track.uri ? urlForMarkdown(track.uri) : null;
  const heading = uri ? `## Now playing\n**[${title}](${uri})**` : `## Now playing\n**${title}**`;
  const author = track.author ? esc(truncate(track.author, 80)) : 'Unknown artist';

  const section = new SectionBuilder().addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`${heading}\n${author}`)
  );

  const thumbUrl = isHttpUrlValue(track.thumbnail)
    ? track.thumbnail
    : isHttpUrlValue(config.avatar)
      ? config.avatar
      : null;
  if (thumbUrl) {
    section.setThumbnailAccessory(
      new ThumbnailBuilder().setURL(thumbUrl).setDescription(`Thumbnail ${track.title ?? 'lagu'}`)
    );
  }
  container.addSectionComponents(section);

  const length = Number(track.length) || 0;
  const position = Math.min(Number(player.position) || 0, length || Number(player.position) || 0);
  const status = player.paused ? 'Paused' : 'Playing';
  const requester = esc(track.requester?.username ?? track.requester?.tag ?? 'Unknown');
  const bar = progressBar(position, length, 14);

  const body = [
    bar,
    `\`${fmt(position)} / ${length > 0 ? fmt(length) : 'LIVE'}\` · ${status}`,
    `Requested by ${requester} · Loop ${loopLabel(player.loop)} · Autoplay ${isAutoplayOn(player) ? 'On' : 'Off'} · Vol ${player.volume}`,
  ].join('\n');

  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(body));
  container.addSeparatorComponents(
    new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
  );

  for (const row of transportRows(player)) {
    container.addActionRowComponents(row);
  }

  return container;
}

export function buildIdleContainer(player) {
  const busy = Boolean(player.data.get('autoplayBusy'));
  const autoplay = isAutoplayOn(player);
  let title = 'Nothing playing';
  let description = `Antrian kosong. Tambahkan lagu dengan \`${config.prefix}play <judul>\`.`;

  if (busy) {
    title = 'Loading next track...';
    description = 'Autoplay sedang mencari lagu berikutnya.';
  } else if (autoplay) {
    title = 'Waiting for the next track...';
    description = 'Autoplay aktif. Bot tetap di voice channel sampai kamu menjalankan stop.';
  } else {
    description = `Autoplay mati. Bot tetap di voice channel. Tambahkan lagu dengan \`${config.prefix}play <judul>\` atau nyalakan autoplay.`;
  }

  const container = new ContainerBuilder()
    .setAccentColor(config.color)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`## ${title}\n${description}`)
    )
    .addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    )
    .addActionRowComponents(actionRow(player));

  return container;
}

export function buildStoppedContainer(message = 'Bot keluar dari voice channel.') {
  return new ContainerBuilder()
    .setAccentColor(config.color)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`## Playback stopped\n${message}`)
    );
}

export function playerPayload(player) {
  return {
    flags: MessageFlags.IsComponentsV2,
    components: [buildPlayerContainer(player)],
    allowedMentions: { parse: [] },
  };
}

export function idlePayload(player) {
  return {
    flags: MessageFlags.IsComponentsV2,
    components: [buildIdleContainer(player)],
    allowedMentions: { parse: [] },
  };
}

export function stoppedPayload(message) {
  return {
    flags: MessageFlags.IsComponentsV2,
    components: [buildStoppedContainer(message)],
    allowedMentions: { parse: [] },
  };
}
