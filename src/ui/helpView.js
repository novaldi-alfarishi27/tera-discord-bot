import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} from 'discord.js';
import { config, isHttpUrlValue } from '../config.js';
import { esc, truncate } from './format.js';

function categoryLabel(category) {
  return category.charAt(0).toUpperCase() + category.slice(1);
}

function avatarUrl(client) {
  return (
    config.avatar ||
    client?.user?.displayAvatarURL?.({ extension: 'png', size: 256 }) ||
    null
  );
}

function linkRow() {
  if (!config.links.length) return null;
  const buttons = config.links.slice(0, 5).map((link) =>
    new ButtonBuilder()
      .setStyle(ButtonStyle.Link)
      .setLabel(truncate(link.label, 80))
      .setURL(link.url)
  );
  return new ActionRowBuilder().addComponents(...buttons);
}

export function buildHelpContainer({ client, registry, prefix, selectedCategory = null }) {
  const commands = registry.all();
  const categories = [...new Set(commands.map((cmd) => cmd.category || 'lain'))];
  const category = categories.includes(selectedCategory) ? selectedCategory : null;

  const container = new ContainerBuilder().setAccentColor(config.color);

  if (config.header) {
    container.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems((item) => item.setURL(config.header))
    );
  }

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`## ${esc(config.name)}\n${config.description}`)
  );

  container.addSeparatorComponents(
    new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
  );

  const stats = [
    `**Prefix** \`${esc(prefix)}\``,
    `**Commands** \`${commands.length}\``,
    `**Modules** \`${categories.length}\``,
  ].join('\n');

  const statsSection = new SectionBuilder().addTextDisplayComponents(
    new TextDisplayBuilder().setContent(stats)
  );
  const avatar = avatarUrl(client);
  if (avatar) {
    statsSection.setThumbnailAccessory(
      new ThumbnailBuilder().setURL(avatar).setDescription(config.name)
    );
  }
  container.addSectionComponents(statsSection);

  container.addSeparatorComponents(
    new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
  );

  if (category) {
    const list = commands
      .filter((cmd) => (cmd.category || 'lain') === category)
      .map((cmd) => `\`${esc(prefix)}${cmd.name}\` ${cmd.description}`)
      .join('\n');
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`**${categoryLabel(category)}**\n${list}`)
    );
  }

  if (categories.length) {
    const select = new StringSelectMenuBuilder()
      .setCustomId('help:category')
      .setPlaceholder('Select a category...')
      .addOptions(
        categories.map((cat) => {
          const option = new StringSelectMenuOptionBuilder()
            .setLabel(categoryLabel(cat))
            .setValue(cat)
            .setDescription(
              `${commands.filter((cmd) => (cmd.category || 'lain') === cat).length} command`
            );
          if (cat === category) option.setDefault(true);
          return option;
        })
      );

    container.addActionRowComponents(
      new ActionRowBuilder().addComponents(select)
    );
  }

  container.addSeparatorComponents(
    new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
  );

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `Gunakan \`${esc(prefix)}help <command>\` untuk detail command.`
    )
  );

  const links = linkRow();
  if (links) container.addActionRowComponents(links);

  return container;
}

export function buildHelpDetailContainer({ client, command, prefix }) {
  const aliases = command.aliases?.length
    ? command.aliases.map((a) => `\`${prefix}${a}\``).join(', ')
    : '-';
  const rawUsage = command.usage || `${prefix}${command.name}`;
  // Usage di command ditulis dengan prefix default '+'; sesuaikan dengan prefix aktif.
  const usage = rawUsage.startsWith('+') ? `${prefix}${rawUsage.slice(1)}` : rawUsage;

  const container = new ContainerBuilder().setAccentColor(config.color);

  if (config.header) {
    container.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems((item) => item.setURL(config.header))
    );
  }

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      [
        `## ${esc(prefix)}${esc(command.name)}`,
        command.description,
        '',
        `**Usage** \`${esc(usage)}\``,
        `**Aliases** ${aliases}`,
        `**Category** ${categoryLabel(command.category || 'lain')}`,
      ].join('\n')
    )
  );

  const avatar = avatarUrl(client);
  if (avatar) {
    container.addSeparatorComponents(
      new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
    );
    const section = new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`**${esc(config.name)}**\n${config.description}`)
      )
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatar).setDescription(config.name));
    container.addSectionComponents(section);
  }

  return container;
}

export function helpPayload(options) {
  return {
    flags: MessageFlags.IsComponentsV2,
    components: [buildHelpContainer(options)],
    allowedMentions: { parse: [] },
  };
}

export function helpDetailPayload(options) {
  return {
    flags: MessageFlags.IsComponentsV2,
    components: [buildHelpDetailContainer(options)],
    allowedMentions: { parse: [] },
  };
}

export function isHelpCategory(value, registry) {
  if (!value) return false;
  return registry.all().some((cmd) => (cmd.category || 'lain') === value);
}

export { isHttpUrlValue };
