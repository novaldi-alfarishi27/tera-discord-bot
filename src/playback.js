import { config } from './config.js';
import { searchAudio } from './lavalink.js';
import { trackKey } from './ui/format.js';

const HISTORY_LIMIT = 100;
const AUTOPLAY_BATCH = 3;

export function initSession(player) {
  const data = player.data;
  if (!data.has('autoplay')) data.set('autoplay', config.autoplay);
  if (!data.has('history')) data.set('history', []);
  if (!data.has('seen')) data.set('seen', new Set());
  if (!data.has('autoplayToken')) data.set('autoplayToken', 0);
  if (!data.has('autoplayBusy')) data.set('autoplayBusy', false);
  if (!data.has('stopped')) data.set('stopped', false);
  return player;
}

export function isAutoplayOn(player) {
  if (!player.data.has('autoplay')) return config.autoplay;
  return Boolean(player.data.get('autoplay'));
}

export function setAutoplay(player, on) {
  player.data.set('autoplay', Boolean(on));
  if (!on) cancelAutoplay(player);
  return Boolean(on);
}

export function bumpAutoplayToken(player) {
  const token = (player.data.get('autoplayToken') ?? 0) + 1;
  player.data.set('autoplayToken', token);
  return token;
}

export function cancelAutoplay(player) {
  bumpAutoplayToken(player);
  player.data.set('autoplayBusy', false);
}

export function recordTrack(player, track) {
  if (!track) return;
  const history = player.data.get('history') ?? [];
  const seen = player.data.get('seen') ?? new Set();

  history.push(track);
  if (history.length > HISTORY_LIMIT) history.shift();

  const key = trackKey(track);
  if (key) seen.add(key);
  if (seen.size > HISTORY_LIMIT * 4) {
    seen.clear();
    for (const t of history) {
      const k = trackKey(t);
      if (k) seen.add(k);
    }
  }

  player.data.set('history', history);
  player.data.set('seen', seen);
}

function knownKeys(player, seen) {
  const keys = new Set(seen);
  for (const track of player.data.get('history') ?? []) {
    const key = trackKey(track);
    if (key) keys.add(key);
  }
  for (const track of player.queue.previous ?? []) {
    const key = trackKey(track);
    if (key) keys.add(key);
  }
  return keys;
}

function buildQueries(track) {
  const clean = (value) => String(value ?? '').replace(/[()[\]{}]/g, ' ').replace(/\s+/g, ' ').trim();
  const title = clean(track.title).slice(0, 80);
  const author = clean(track.author).slice(0, 60);
  const queries = [];
  if (author && title) queries.push(`${author} ${title} radio`);
  if (author) queries.push(`${author} mix`);
  if (title) queries.push(`${title} radio`);
  return [...new Set(queries)].map((q) => q.slice(0, 120)).filter(Boolean);
}

async function searchRelated(client, player) {
  const history = player.data.get('history') ?? [];
  const last = history.at(-1) ?? player.queue.previous?.[0];
  if (!last) return [];

  const seen = knownKeys(player, player.data.get('seen') ?? new Set());
  const lastKey = trackKey(last);

  for (const query of buildQueries(last)) {
    try {
      const result = await searchAudio(client, player, query, client.user ?? last.requester);
      if (!result?.tracks?.length) continue;

      const fresh = result.tracks.filter((track) => {
        if (!track || track.isStream) return false;
        const key = trackKey(track);
        if (!key || key === lastKey) return false;
        return !seen.has(key);
      });

      // Deduplicate within this result batch.
      const picked = [];
      const pickedKeys = new Set();
      for (const track of fresh) {
        const key = trackKey(track);
        if (pickedKeys.has(key)) continue;
        pickedKeys.add(key);
        picked.push(track);
        if (picked.length >= AUTOPLAY_BATCH) break;
      }
      if (picked.length) return picked;
    } catch (err) {
      console.warn(`[autoplay] search gagal guild=${player.guildId}: ${err.message}`);
    }
  }
  return [];
}

function replayHistory(player) {
  const history = player.data.get('history') ?? [];
  if (!history.length) return [];

  const shuffled = [...history].sort(() => Math.random() - 0.5);
  const picked = [];
  const keys = new Set();
  for (const track of shuffled) {
    const key = trackKey(track);
    if (!key || keys.has(key)) continue;
    keys.add(key);
    picked.push(track);
    if (picked.length >= AUTOPLAY_BATCH) break;
  }
  return picked;
}

export async function findAutoplayTracks(client, player) {
  const related = await searchRelated(client, player);
  if (related.length) return related;
  return replayHistory(player);
}

export async function handlePlayerEmpty(client, player) {
  if (player.data.get('stopped')) return false;
  if (player.data.get('autoplayBusy')) return false;
  if (!isAutoplayOn(player)) return false;

  const token = bumpAutoplayToken(player);
  player.data.set('autoplayBusy', true);

  try {
    const next = await findAutoplayTracks(client, player);

    if (token !== player.data.get('autoplayToken')) return false;
    if (player.data.get('stopped')) return false;
    if (!isAutoplayOn(player)) return false;
    if (player.queue.current || player.queue.size > 0) return false;
    if (!next.length) return false;

    for (const track of next) player.queue.add(track);
    await player.play();
    return true;
  } catch (err) {
    console.error(`[autoplay] gagal guild=${player.guildId}: ${err.message}`);
    return false;
  } finally {
    if (player.data.get('autoplayToken') === token) {
      player.data.set('autoplayBusy', false);
    }
  }
}

export async function stopPlayer(player) {
  player.data.set('stopped', true);
  cancelAutoplay(player);
  try {
    player.queue.clear();
  } catch {}
  try {
    await player.destroy();
  } catch (err) {
    // destroy() bisa gagal di tahap disconnect kalau state sudah tidak sinkron.
    try { player.shoukaku?.clean?.(); } catch {}
    try { player.kazagumo?.players?.delete(player.guildId); } catch {}
    console.warn(`[stop] destroy fallback guild=${player.guildId}: ${err.message}`);
  }
}
