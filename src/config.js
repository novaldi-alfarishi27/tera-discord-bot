import 'dotenv/config';

const tokens = (process.env.TOKENS ?? '')
  .split(',')
  .map((t) => t.trim())
  .filter(Boolean);

const prefix = process.env.PREFIX || '+';

const DEFAULT_BUTTONS = {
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

function isHttpUrl(value) {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function parseButtons(raw) {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter(([, v]) => typeof v === 'string' && v.length > 0)
    );
  } catch (err) {
    console.warn(`[config] PLAYER_BUTTONS bukan JSON valid: ${err.message}`);
    return {};
  }
}

function parseColor(raw) {
  const value = Number.parseInt(String(raw || 'e4addb').replace(/^#/, ''), 16);
  return Number.isFinite(value) && value >= 0 && value <= 0xffffff ? value : 0xe4addb;
}

function parseVolume(raw) {
  const value = Number.parseInt(raw ?? '100', 10);
  if (!Number.isFinite(value)) return 100;
  return Math.min(200, Math.max(0, value));
}

function parseUpdateMs(raw) {
  const value = Number.parseInt(raw ?? '5000', 10);
  if (!Number.isFinite(value)) return 5000;
  return Math.max(2000, value);
}

const rawLinks = ['WEBSITE', 'SUPPORT']
  .map((key) => ({
    url: process.env[`${key}_URL`],
    label: process.env[`${key}_BUTTON`] || (key === 'WEBSITE' ? 'Website' : 'Support'),
  }))
  .filter((link) => isHttpUrl(link.url));

const activity = process.env.BOT_ACTIVITY || `${prefix}help`;

export const config = {
  tokens,
  prefix,
  lavalink: {
    name: process.env.LAVA_NAME ?? 'vinster-shared',
    url: process.env.LAVA_URL ?? 'freelavalinkvinster.in:9018',
    auth: process.env.LAVA_AUTH ?? 'youshallnotpass',
    secure: (process.env.LAVA_SECURE ?? 'false') === 'true',
  },
  autoplay: !['false', '0', 'off'].includes(String(process.env.AUTOPLAY ?? 'true').toLowerCase()),
  name: process.env.BOT_NAME || 'Music',
  description: process.env.BOT_DESCRIPTION || 'Putar musik bersama teman di voice channel.',
  header: isHttpUrl(process.env.HEADER_URL) ? process.env.HEADER_URL : null,
  avatar: isHttpUrl(process.env.AVATAR_URL) ? process.env.AVATAR_URL : null,
  color: parseColor(process.env.ACCENT_COLOR),
  links: rawLinks,
  buttons: { ...DEFAULT_BUTTONS, ...parseButtons(process.env.PLAYER_BUTTONS) },
  activity,
  defaultVolume: parseVolume(process.env.DEFAULT_VOLUME),
  playerUpdateMs: parseUpdateMs(process.env.PLAYER_UPDATE_MS),
};

export function assertConfig() {
  if (config.tokens.length === 0) {
    throw new Error('TOKENS kosong. Isi di .env (pisah dengan koma).');
  }
}

export function isHttpUrlValue(value) {
  return isHttpUrl(value);
}
