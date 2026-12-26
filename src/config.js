import 'dotenv/config';

export const DEFAULT_BUTTONS = {
  previous: '⏮',
  pause: '⏸',
  resume: '▶',
  skip: '⏭',
  loop: '🔁',
  shuffle: '🔀',
  queue: 'Queue',
  lyrics: 'Lyrics',
  filters: 'Filters',
  volume: '🔊',
  like: 'Like',
  autoplay: 'Autoplay',
  stop: 'Stop',
  close: 'Close',
};

const tokens = (process.env.TOKENS ?? '')
  .split(',')
  .map((t) => t.trim())
  .filter(Boolean);

function isHttpUrl(value) {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isHttpUrlValue(value) {
  return isHttpUrl(value);
}

export function normalizeHexColor(raw) {
  const value = String(raw ?? '').trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(value)) return null;
  return value.toLowerCase();
}

export function hexToColorNumber(hex) {
  return Number.parseInt(hex, 16);
}

function parseButtons(raw) {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter(
        ([key, value]) =>
          Object.hasOwn(DEFAULT_BUTTONS, key) &&
          typeof value === 'string' &&
          value.trim().length > 0
      )
    );
  } catch (err) {
    console.warn(`[config] PLAYER_BUTTONS bukan JSON valid: ${err.message}`);
    return {};
  }
}

function parseColor(raw) {
  const hex = normalizeHexColor(raw);
  return hex ? hexToColorNumber(hex) : 0xe4addb;
}

function parseVolume(raw) {
  const value = Number.parseInt(raw ?? '100', 10);
  if (!Number.isFinite(value)) return 100;
  return Math.min(200, Math.max(0, value));
}

function parseUpdateMs(raw) {
  const value = Number.parseInt(raw ?? '5000', 10);
  if (!Number.isFinite(value)) return 5000;
  return Math.min(60000, Math.max(2000, value));
}

function buildEnvSnapshot() {
  const prefix = process.env.PREFIX || '+';
  const accentColor = normalizeHexColor(process.env.ACCENT_COLOR) ?? 'e4addb';

  const website = {
    label: process.env.WEBSITE_BUTTON || 'Website',
    url: isHttpUrl(process.env.WEBSITE_URL) ? process.env.WEBSITE_URL : '',
  };
  const support = {
    label: process.env.SUPPORT_BUTTON || 'Support',
    url: isHttpUrl(process.env.SUPPORT_URL) ? process.env.SUPPORT_URL : '',
  };

  return {
    prefix,
    name: process.env.BOT_NAME || 'Music',
    description: process.env.BOT_DESCRIPTION || 'Putar musik bersama teman di voice channel.',
    activity: process.env.BOT_ACTIVITY || `${prefix}help`,
    header: isHttpUrl(process.env.HEADER_URL) ? process.env.HEADER_URL : '',
    avatar: isHttpUrl(process.env.AVATAR_URL) ? process.env.AVATAR_URL : '',
    accentColor,
    website,
    support,
    buttons: {
      ...DEFAULT_BUTTONS,
      ...parseButtons(process.env.PLAYER_BUTTONS),
    },
    autoplay: !['false', '0', 'off'].includes(String(process.env.AUTOPLAY ?? 'true').toLowerCase()),
    defaultVolume: parseVolume(process.env.DEFAULT_VOLUME),
    playerUpdateMs: parseUpdateMs(process.env.PLAYER_UPDATE_MS),
  };
}

const envDefaults = buildEnvSnapshot();

export function getEnvConfig() {
  return structuredClone(envDefaults);
}

export function linksFromSnapshot(snapshot) {
  return [snapshot.website, snapshot.support]
    .filter((link) => isHttpUrl(link?.url))
    .map((link) => ({ label: link.label, url: link.url }));
}

export const config = {
  tokens,
  lavalink: {
    name: process.env.LAVA_NAME ?? 'vinster-shared',
    url: process.env.LAVA_URL ?? 'freelavalinkvinster.in:9018',
    auth: process.env.LAVA_AUTH ?? 'youshallnotpass',
    secure: (process.env.LAVA_SECURE ?? 'false') === 'true',
  },
  prefix: envDefaults.prefix,
  name: envDefaults.name,
  description: envDefaults.description,
  activity: envDefaults.activity,
  header: envDefaults.header || null,
  avatar: envDefaults.avatar || null,
  accentColor: envDefaults.accentColor,
  color: parseColor(envDefaults.accentColor),
  website: { ...envDefaults.website },
  support: { ...envDefaults.support },
  links: linksFromSnapshot(envDefaults),
  buttons: { ...envDefaults.buttons },
  autoplay: envDefaults.autoplay,
  defaultVolume: envDefaults.defaultVolume,
  playerUpdateMs: envDefaults.playerUpdateMs,
};

export function applyEditableConfig(snapshot) {
  config.prefix = snapshot.prefix;
  config.name = snapshot.name;
  config.description = snapshot.description;
  config.activity = snapshot.activity;
  config.header = isHttpUrl(snapshot.header) ? snapshot.header : null;
  config.avatar = isHttpUrl(snapshot.avatar) ? snapshot.avatar : null;
  config.accentColor = normalizeHexColor(snapshot.accentColor) ?? 'e4addb';
  config.color = hexToColorNumber(config.accentColor);
  config.website = {
    label: snapshot.website?.label || 'Website',
    url: snapshot.website?.url || '',
  };
  config.support = {
    label: snapshot.support?.label || 'Support',
    url: snapshot.support?.url || '',
  };
  config.links = linksFromSnapshot({ website: config.website, support: config.support });
  config.buttons = { ...DEFAULT_BUTTONS, ...snapshot.buttons };
  config.autoplay = Boolean(snapshot.autoplay);
  config.defaultVolume = snapshot.defaultVolume;
  config.playerUpdateMs = snapshot.playerUpdateMs;
  return config;
}

export function assertConfig() {
  if (config.tokens.length === 0) {
    throw new Error('TOKENS kosong. Isi di .env (pisah dengan koma).');
  }
}
