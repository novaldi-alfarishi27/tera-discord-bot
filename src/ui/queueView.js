import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MessageFlags,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
} from 'discord.js';
import { config } from '../config.js';
import { esc, fmt, truncate } from './format.js';

const PER_PAGE = 10;

export function buildQueueContainer(player, page = 0) {
  const total = player.queue.size;
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const p = Math.min(Math.max(0, Math.trunc(page) || 0), pages - 1);
  const slice = player.queue.slice(p * PER_PAGE, p * PER_PAGE + PER_PAGE);

  const current = player.queue.current
    ? `**Now playing** ${esc(truncate(player.queue.current.title, 70))} — ${fmt(player.queue.current.length)}`
    : '**Now playing** —';

  const list = slice.length
    ? slice
        .map((t, i) => {
          const n = p * PER_PAGE + i + 1;
          return `\`${n}.\` ${esc(truncate(t.title, 70))} — ${fmt(t.length)}`;
        })
        .join('\n')
    : 'Antrian kosong.';

  const prev = new ButtonBuilder()
    .setCustomId(`queue:prev:${p}`)
    .setLabel('Prev')
    .setStyle(ButtonStyle.Secondary)
    .setDisabled(p <= 0);

  const next = new ButtonBuilder()
    .setCustomId(`queue:next:${p}`)
    .setLabel('Next')
    .setStyle(ButtonStyle.Secondary)
    .setDisabled(p >= pages - 1);

  const close = new ButtonBuilder()
    .setCustomId('queue:close')
    .setLabel('Close')
    .setStyle(ButtonStyle.Secondary);

  const row = new ActionRowBuilder().addComponents(prev, next, close);

  return new ContainerBuilder()
    .setAccentColor(config.color)
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`## Queue\n${current}\n\n${list}`)
    )
    .addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    )
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`Page ${p + 1}/${pages} · ${total} lagu di antrian`)
    )
    .addActionRowComponents(row);
}

export function queuePayload(player, page = 0, ephemeral = true) {
  return {
    flags: MessageFlags.IsComponentsV2 | (ephemeral ? MessageFlags.Ephemeral : 0),
    components: [buildQueueContainer(player, page)],
    allowedMentions: { parse: [] },
  };
}

// interaction.update() tidak boleh mengirim ulang flag Ephemeral; cukup V2.
export function queueUpdatePayload(player, page = 0) {
  return {
    flags: MessageFlags.IsComponentsV2,
    components: [buildQueueContainer(player, page)],
    allowedMentions: { parse: [] },
  };
}

export function queueClosedPayload() {
  return {
    flags: MessageFlags.IsComponentsV2,
    components: [
      new ContainerBuilder()
        .setAccentColor(config.color)
        .addTextDisplayComponents(new TextDisplayBuilder().setContent('Queue ditutup.')),
    ],
    allowedMentions: { parse: [] },
  };
}
