import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { ActivityType, ComponentType, MessageFlags } from 'discord.js';
import { resolve } from '../src/commands/registry.js';
import { parseTime } from '../src/ui/helpers.js';
import { registerAll } from '../src/commands/index.js';
import {
  DEFAULT_BUTTONS,
  applyEditableConfig,
  config,
  getEnvConfig,
  normalizeHexColor,
} from '../src/config.js';
import {
  getEditableConfig,
  loadRuntimeConfig,
  resetRuntimeConfig,
  runtimeConfigLocation,
  saveRuntimeConfig,
  validateConfigPatch,
} from '../src/runtimeConfig.js';
import { startDashboardServer } from '../src/dashboardServer.js';
import { applyPresence } from '../src/events/ready.js';
import {
  handlePlayerEmpty,
  initSession,
  recordTrack,
  setAutoplay,
  stopPlayer,
} from '../src/playback.js';
import { activePlayer, clientFor, routeCommand } from '../src/rotation.js';
import { attachMessageHandler } from '../src/events/messageCreate.js';
import { playerPayload } from '../src/ui/playerView.js';
import { helpPayload, helpDetailPayload } from '../src/ui/helpView.js';
import { queuePayload } from '../src/ui/queueView.js';

const registry = registerAll();

// ---- registry & aliases ----
assert.equal(resolve('seek')?.name, 'seek');
assert.equal(resolve('p')?.name, 'play');
assert.equal(resolve('np')?.name, 'nowplaying');
assert.equal(resolve('ap')?.name, 'autoplay');
assert.equal(parseTime('1:30'), 90000);
assert.equal(parseTime('90'), 90000);

// ---- seek command with a mock Kazagumo player ----
function makeQueue() {
  class FakeQueue extends Array {
    constructor() {
      super();
      this.current = null;
      this.previous = [];
    }
    get size() {
      return this.length;
    }
    add(track) {
      const list = Array.isArray(track) ? track : [track];
      for (const t of list) {
        if (!this.current) this.current = t;
        else this.push(t);
      }
      return this;
    }
    clear() {
      this.length = 0;
      this.current = null;
      return this;
    }
    shuffle() {
      this.reverse();
      return this;
    }
  }
  return new FakeQueue();
}

function makePlayer(overrides = {}) {
  const player = {
    guildId: 'g1',
    voiceId: 'vc1',
    paused: false,
    loop: 'none',
    volume: 100,
    position: 90000,
    data: new Map(),
    queue: makeQueue(),
    played: 0,
    destroyed: 0,
    async play() {
      this.played++;
      return this;
    },
    async destroy() {
      this.destroyed++;
    },
    ...overrides,
  };
  return initSession(player);
}

const seekPlayer = makePlayer({
  queue: makeQueue(),
});
seekPlayer.queue.current = {
  title: 'Song A',
  length: 200000,
  author: 'X',
  requester: { username: 'u' },
  isSeekable: true,
};
let seekCalls = 0;
seekPlayer.seek = async () => {
  seekCalls++;
  return seekPlayer;
};
const seekMessage = {
  guild: { id: 'g1', members: { me: {} }, channels: { cache: new Map() } },
  member: {
    voice: { channel: { id: 'vc1', permissionsFor: () => ({ has: () => true }) } },
    user: { id: 'u1' },
  },
  channel: { id: 'c1' },
  reply: async () => {},
};
const seekCtx = {
  args: ['1:30'],
  message: seekMessage,
  client: {
    kazagumo: {
      players: new Map([['g1', seekPlayer]]),
      createPlayer: async () => seekPlayer,
    },
  },
};
await resolve('seek').run(seekCtx);
assert.equal(seekCalls, 1, 'seek command harus memanggil player.seek');

// ---- autoplay picks fresh related tracks ----
const client = {
  user: { id: 'bot1', username: 'Bot' },
  kazagumo: {
    search: async () => ({
      tracks: [
        { identifier: 'old', uri: 'u-old', title: 'Old', author: 'Artist', isStream: false },
        { identifier: 'new1', uri: 'u-new1', title: 'New 1', author: 'Artist', isStream: false },
        { identifier: 'new2', uri: 'u-new2', title: 'New 2', author: 'Artist', isStream: false },
      ],
    }),
  },
};
const autoplayPlayer = makePlayer();
recordTrack(autoplayPlayer, {
  identifier: 'old',
  uri: 'u-old',
  title: 'Old',
  author: 'Artist',
  isStream: false,
});
const started = await handlePlayerEmpty(client, autoplayPlayer);
assert.equal(started, true, 'autoplay harus mulai');
assert.equal(autoplayPlayer.played, 1);
assert.equal(autoplayPlayer.queue.current.identifier, 'new1');
assert.equal(autoplayPlayer.queue.size, 1);
assert.equal(autoplayPlayer.data.get('autoplayBusy'), false);

// ---- autoplay off: stays in voice, does not destroy or play ----
const offPlayer = makePlayer();
recordTrack(offPlayer, {
  identifier: 'old',
  uri: 'u-old',
  title: 'Old',
  author: 'Artist',
  isStream: false,
});
setAutoplay(offPlayer, false);
const offStarted = await handlePlayerEmpty(client, offPlayer);
assert.equal(offStarted, false);
assert.equal(offPlayer.played, 0);
assert.equal(offPlayer.destroyed, 0, 'bot tidak boleh keluar saat queue kosong');

// ---- autoplay fallback: replay history when search empty ----
const fallbackClient = {
  ...client,
  kazagumo: { search: async () => ({ tracks: [] }) },
};
const fallbackPlayer = makePlayer();
recordTrack(fallbackPlayer, {
  identifier: 'only',
  uri: 'u-only',
  title: 'Only',
  author: 'Artist',
  isStream: false,
});
const fallbackStarted = await handlePlayerEmpty(fallbackClient, fallbackPlayer);
assert.equal(fallbackStarted, true);
assert.equal(fallbackPlayer.played, 1);
assert.equal(fallbackPlayer.queue.current.identifier, 'only');

// ---- stop tears down session ----
await stopPlayer(fallbackPlayer);
assert.equal(fallbackPlayer.data.get('stopped'), true);
assert.equal(fallbackPlayer.destroyed, 1);
assert.equal(fallbackPlayer.queue.size, 0);

// ---- multi-bot routing: 1 bot per voice channel, pilih bot free otomatis ----
function makeBot(name) {
  const bot = new EventEmitter();
  bot.name = name;
  bot.isReady = () => true;
  bot.guilds = { cache: new Map([['g1', {}]]) };
  bot.kazagumo = { players: new Map() };
  return bot;
}

function makeSession(voiceId, { textId = 'c1', channelId = null, stopped = false } = {}) {
  const player = {
    guildId: 'g1',
    voiceId,
    textId,
    data: new Map(),
    queue: makeQueue(),
  };
  initSession(player);
  if (stopped) player.data.set('stopped', true);
  if (channelId) player.data.set('panel', { channelId, messageId: 'm1' });
  return player;
}

const bots = [makeBot('tera1'), makeBot('tera2'), makeBot('tera3')];
bots[0].kazagumo.players.set('g1', makeSession('vc1'));
bots[1].kazagumo.players.set('g1', makeSession('vc2'));

// +play/+join di voice channel yang sudah ada bot -> pakai bot itu.
assert.equal(routeCommand(bots, 'g1', { routing: 'create', voiceId: 'vc1' }).client, bots[0]);
assert.equal(routeCommand(bots, 'g1', { routing: 'create', voiceId: 'vc2' }).client, bots[1]);

// +play di voice channel baru -> otomatis pakai bot yang masih free (tera3).
const freeRoute = routeCommand(bots, 'g1', { routing: 'create', voiceId: 'vc3' });
assert.equal(freeRoute.client, bots[2]);
assert.equal(freeRoute.reason, 'free');

// Semua bot terpakai di channel berbeda -> tidak mencuri sesi, beri pesan all-busy.
bots[2].kazagumo.players.set('g1', makeSession('vc3'));
const busyRoute = routeCommand(bots, 'g1', { routing: 'create', voiceId: 'vc4' });
assert.equal(busyRoute.reason, 'all-busy');
assert.ok(busyRoute.client, 'tetap pilih satu bot untuk mengirim pesan error');

// Command sesi (pause/skip/queue/dll) hanya dilayani bot di voice channel user.
assert.equal(routeCommand(bots, 'g1', { routing: 'session', voiceId: 'vc2' }).client, bots[1]);
assert.equal(routeCommand(bots, 'g1', { routing: 'session', voiceId: 'vc9' }).reason, 'no-session');

// +help hanya dijawab satu bot; kalau user di voice yang ada botnya, bot itu yang jawab.
const helpRoute = routeCommand(bots, 'g1', { routing: 'any' });
assert.ok(helpRoute.client);
assert.equal(routeCommand(bots, 'g1', { routing: 'any', voiceId: 'vc2' }).client, bots[1]);

// +stop ketika user sudah keluar voice: satu sesi -> sesi itu; banyak sesi -> cocokkan channel panel.
const singleBot = [makeBot('a'), makeBot('b')];
singleBot[0].kazagumo.players.set('g1', makeSession('vc1'));
assert.equal(routeCommand(singleBot, 'g1', { routing: 'active' }).client, singleBot[0]);
bots[0].kazagumo.players.get('g1').data.set('panel', { channelId: 'c-panel', messageId: 'm1' });
assert.equal(
  routeCommand(bots, 'g1', { routing: 'active', channelId: 'c-panel' }).client,
  bots[0]
);
assert.equal(
  routeCommand(bots, 'g1', { routing: 'active', channelId: 'c-lain' }).reason,
  'ambiguous-session'
);
assert.equal(routeCommand(bots, 'g1', { routing: 'active', voiceId: 'vc9' }).reason, 'no-session');

// Player yang sudah stopped tidak dianggap memegang sesi.
bots[0].kazagumo.players.set('g1', makeSession('vc5', { stopped: true }));
assert.equal(activePlayer(bots[0], 'g1'), null);
assert.equal(routeCommand(bots, 'g1', { routing: 'create', voiceId: 'vc5' }).client, bots[0]);

// clientFor kompatibel: pilih bot yang punya player aktif.
const cfA = makeBot('cfA');
const cfB = makeBot('cfB');
cfB.kazagumo.players.set('g1', makeSession('vc1'));
assert.equal(clientFor([cfA, cfB], 'g1'), cfB);
assert.equal(clientFor([cfA, cfB], 'g1', 'vc1'), cfB);

// ---- messageCreate: hanya satu bot yang merespon, dialihkan ke bot free ----
const routedBots = [makeBot('r1'), makeBot('r2'), makeBot('r3')];
routedBots[0].kazagumo.players.set('g1', makeSession('vc1'));
const ran = [];
const replies = [];
const fakeRegistry = {
  resolve(raw) {
    if (raw === 'play') {
      return {
        name: 'play',
        routing: 'create',
        run: async ({ client, message }) => {
          ran.push(client.name);
          message.reply = async () => {};
        },
      };
    }
    if (raw === 'skip') {
      return {
        name: 'skip',
        routing: 'session',
        run: async ({ client }) => {
          ran.push(`skip:${client.name}`);
        },
      };
    }
    return null;
  },
};
for (const c of routedBots) attachMessageHandler(c, routedBots, '+', fakeRegistry);

function makeMessage(content, voiceId = null) {
  return {
    content,
    author: { bot: false, id: 'u1' },
    guild: { id: 'g1' },
    member: voiceId ? { voice: { channelId: voiceId, channel: { id: voiceId } } } : {},
    channel: { id: `text-${voiceId ?? 'none'}` },
    reply: async (payload) => {
      replies.push(typeof payload === 'string' ? payload : payload.content ?? 'panel');
    },
  };
}

async function dispatch(msg) {
  for (const c of routedBots) c.emit('messageCreate', msg);
  await new Promise((resolve) => setImmediate(resolve));
}

// r1 sibuk di vc1, user +play di vc2 -> hanya r2 (free) yang jalan.
await dispatch(makeMessage('+play lagu', 'vc2'));
assert.deepEqual(ran, ['r2']);
assert.equal(replies.length, 0);

// r2 sekarang memegang vc2; user +play di vc3 -> dialihkan ke r3.
ran.length = 0;
routedBots[1].kazagumo.players.set('g1', makeSession('vc2'));
await dispatch(makeMessage('+play lagu lain', 'vc3'));
assert.deepEqual(ran, ['r3']);

// r3 memegang vc3; semua bot terpakai -> tepat satu balasan all-busy, tidak ada sesi baru.
routedBots[2].kazagumo.players.set('g1', makeSession('vc3'));
ran.length = 0;
await dispatch(makeMessage('+play lagu lain', 'vc4'));
assert.deepEqual(ran, []);
assert.equal(replies.length, 1);
assert.match(replies[0], /Semua bot sedang dipakai/);

// +skip di voice channel tanpa bot -> satu balasan no-session, command tidak dijalankan.
replies.length = 0;
await dispatch(makeMessage('+skip', 'vc9'));
assert.deepEqual(ran, []);
assert.equal(replies.length, 1);
assert.match(replies[0], /Tidak ada player aktif di voice channel kamu/);

// +help tidak di-gate per voice -> tepat satu bot merespon (tidak 3x).
const helpReplies = [];
routedBots[0].kazagumo.players.clear();
const helpRegistry = {
  resolve: (raw) =>
    raw === 'help'
      ? {
          name: 'help',
          routing: 'any',
          run: async ({ message }) => {
            helpReplies.push(message);
          },
        }
      : null,
};
const helpBots = [makeBot('h1'), makeBot('h2'), makeBot('h3')];
for (const c of helpBots) attachMessageHandler(c, helpBots, '+', helpRegistry);
const helpMessage = makeMessage('+help');
for (const c of helpBots) c.emit('messageCreate', helpMessage);
await new Promise((resolve) => setImmediate(resolve));
assert.equal(helpReplies.length, 1, 'help harus dijawab tepat satu bot');

// ---- Components V2 player view ----
const viewPlayer = makePlayer({
  position: 90000,
});
viewPlayer.queue.current = {
  title: 'Joon - Take Time (feat. bixby)',
  length: 200000,
  author: 'Joon',
  uri: 'https://youtube.com/watch?v=abc',
  thumbnail: 'https://i.ytimg.com/vi/abc/hq.jpg',
  requester: { username: '21memory' },
  isSeekable: true,
};
const playerJson = JSON.parse(JSON.stringify(playerPayload(viewPlayer)));
assert.equal(playerJson.flags, MessageFlags.IsComponentsV2);
assert.equal(playerJson.components[0].type, ComponentType.Container);
const playerParts = playerJson.components[0].components;
assert.equal(playerParts.filter((c) => c.type === ComponentType.ActionRow).length, 3);
const buttons = playerParts
  .filter((c) => c.type === ComponentType.ActionRow)
  .flatMap((row) => row.components.map((b) => b.label));
assert.deepEqual(buttons, ['⏮', '⏸', '⏭', '🔁', '🔀', 'Queue', 'Lyrics', 'Filters', '🔊', 'Like', 'Autoplay', 'Stop', 'Close']);

// ---- Components V2 queue view (ephemeral) ----
const queueJson = JSON.parse(JSON.stringify(queuePayload(viewPlayer, 0, true)));
assert.equal(queueJson.flags, MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral);
assert.equal(queueJson.components[0].type, ComponentType.Container);

// ---- Components V2 help view with header, avatar, category select, bottom links ----
config.header = 'https://example.com/banner.png';
config.avatar = 'https://example.com/avatar.png';
config.links = [
  { label: 'Website', url: 'https://example.com' },
  { label: 'Support', url: 'https://example.com/support' },
];
const helpJson = JSON.parse(
  JSON.stringify(
    helpPayload({
      client: { user: { displayAvatarURL: () => 'https://cdn.discordapp.com/embed/avatars/0.png' } },
      registry,
      prefix: '+',
    })
  )
);
assert.equal(helpJson.flags, MessageFlags.IsComponentsV2);
assert.equal(helpJson.components[0].type, ComponentType.Container);
const helpParts = helpJson.components[0].components;
assert.equal(helpParts[0].type, ComponentType.MediaGallery, 'header harus di atas');
assert.equal(helpParts.at(-1).type, ComponentType.ActionRow, 'tombol link harus di bawah');
assert.deepEqual(helpParts.at(-1).components.map((b) => b.label), ['Website', 'Support']);
assert.equal(helpParts.at(-1).components[0].style, 5, 'tombol harus style Link');
assert.ok(
  helpParts.some((c) => c.type === ComponentType.ActionRow && c.components[0]?.type === ComponentType.StringSelect),
  'select kategori harus ada'
);
assert.ok(
  helpParts.some((c) => c.type === ComponentType.Section && c.accessory?.type === ComponentType.Thumbnail),
  'thumbnail avatar harus ada'
);

// ---- Dashboard runtime config & HTTP API ----
applyEditableConfig(getEnvConfig());
const envBase = getEnvConfig();

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tera-dashboard-test-'));
const prevDashboardEnv = {
  DASHBOARD_CONFIG_PATH: process.env.DASHBOARD_CONFIG_PATH,
  DASHBOARD_API_KEY: process.env.DASHBOARD_API_KEY,
  DASHBOARD_PORT: process.env.DASHBOARD_PORT,
  DASHBOARD_HOST: process.env.DASHBOARD_HOST,
};
process.env.DASHBOARD_CONFIG_PATH = path.join(tmpDir, 'dashboard-config.json');

function getFreePort() {
  return new Promise((resolvePromise, rejectPromise) => {
    const probe = net.createServer();
    probe.once('error', rejectPromise);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolvePromise(port));
    });
  });
}

try {
  const configFile = runtimeConfigLocation();
  assert.equal(configFile, path.join(tmpDir, 'dashboard-config.json'));
  assert.equal(fs.existsSync(configFile), false);
  assert.equal(loadRuntimeConfig().loaded, false);
  assert.equal(normalizeHexColor('#E4ADDB'), 'e4addb');

  // Validasi ketat payload dashboard.
  for (const [payload, expected] of [
    [{ prefix: '' }, /Prefix/],
    [{ prefix: 'abcdef' }, /Prefix/],
    [{ prefix: 'a b' }, /Prefix/],
    [{ name: '   ' }, /Nama bot/],
    [{ description: '' }, /Deskripsi bot/],
    [{ activity: '' }, /Activity bot/],
    [{ header: 'javascript:alert(1)' }, /URL header/],
    [{ avatar: 'ftp://example.com/a.png' }, /URL avatar/],
    [{ accentColor: '#12345' }, /Warna aksen/],
    [{ website: 'https://example.com' }, /Tombol Website/],
    [{ website: { label: '', url: '' } }, /Label Tombol Website/],
    [{ support: { label: 'Support', url: 'bukan-url' } }, /URL Tombol Support/],
    [{ buttons: { unknown: 'x' } }, /tidak dikenal/],
    [{ buttons: { pause: 123 } }, /Label tombol pause/],
    [{ buttons: { pause: 'x'.repeat(81) } }, /Label tombol pause/],
    [{ autoplay: 'true' }, /Autoplay/],
    [{ defaultVolume: 201 }, /Volume default/],
    [{ defaultVolume: 50.5 }, /Volume default/],
    [{ playerUpdateMs: 1999 }, /Interval update panel/],
    [{ playerUpdateMs: 60001 }, /Interval update panel/],
  ]) {
    const result = validateConfigPatch(payload, envBase);
    assert.equal(result.ok, false, `payload harus ditolak: ${JSON.stringify(payload)}`);
    assert.ok(
      result.errors.some((message) => expected.test(message)),
      `error ${expected} tidak ditemukan pada: ${JSON.stringify(result.errors)}`
    );
  }
  assert.equal(validateConfigPatch(null, envBase).ok, false);
  assert.equal(validateConfigPatch([], envBase).ok, false);

  // Patch parsial mempertahankan field lain.
  const partialPatch = validateConfigPatch({ defaultVolume: 75 }, envBase);
  assert.equal(partialPatch.ok, true);
  assert.equal(partialPatch.value.defaultVolume, 75);
  assert.equal(partialPatch.value.name, envBase.name);
  assert.equal(partialPatch.value.prefix, envBase.prefix);

  // Simpan override dan pastikan objek config hidup ikut berubah in-place.
  const fullButtons = { ...envBase.buttons, pause: 'Jeda', stop: 'Hentikan' };
  const saved = saveRuntimeConfig({
    prefix: '!',
    name: 'Tera Runtime',
    description: 'Deskripsi runtime',
    activity: '!help | Runtime',
    header: 'https://example.com/banner.png',
    avatar: 'https://example.com/avatar.png',
    accentColor: '#12AB34',
    website: { label: 'Situs', url: 'https://example.com' },
    support: { label: 'Bantuan', url: 'https://example.com/help' },
    buttons: fullButtons,
    autoplay: false,
    defaultVolume: 80,
    playerUpdateMs: 3000,
  });
  assert.equal(saved.ok, true);
  assert.equal(fs.existsSync(configFile), true);
  assert.equal(JSON.parse(fs.readFileSync(configFile, 'utf8')).prefix, '!');
  assert.equal(config.prefix, '!');
  assert.equal(config.name, 'Tera Runtime');
  assert.equal(config.description, 'Deskripsi runtime');
  assert.equal(config.activity, '!help | Runtime');
  assert.equal(config.header, 'https://example.com/banner.png');
  assert.equal(config.avatar, 'https://example.com/avatar.png');
  assert.equal(config.accentColor, '12ab34');
  assert.equal(config.color, 0x12ab34);
  assert.deepEqual(config.links, [
    { label: 'Situs', url: 'https://example.com' },
    { label: 'Bantuan', url: 'https://example.com/help' },
  ]);
  assert.equal(config.buttons.pause, 'Jeda');
  assert.equal(config.buttons.stop, 'Hentikan');
  assert.equal(config.buttons.queue, envBase.buttons.queue);
  assert.equal(config.autoplay, false);
  assert.equal(config.defaultVolume, 80);
  assert.equal(config.playerUpdateMs, 3000);
  assert.deepEqual(getEditableConfig(), saved.config);

  // Teks help detail mengikuti prefix dinamis.
  const prefixedHelp = helpDetailPayload({
    client: { user: { displayAvatarURL: () => 'https://cdn.example/a.png' } },
    command: resolve('play'),
    prefix: config.prefix,
  });
  const prefixedUsage = JSON.parse(JSON.stringify(prefixedHelp)).components[0].components
    .map((component) => component.content ?? '')
    .join('\n');
  assert.ok(prefixedUsage.includes('**Usage** `!play \\<judul/url\\>`'));
  assert.ok(!prefixedUsage.includes('+play'));

  // Load ulang dari file setelah config hidup dikembalikan ke default .env.
  applyEditableConfig(getEnvConfig());
  assert.equal(config.prefix, envBase.prefix);
  const loaded = loadRuntimeConfig();
  assert.equal(loaded.loaded, true);
  assert.equal(config.prefix, '!');
  assert.equal(config.color, 0x12ab34);

  // File rusak / tidak valid tidak boleh mengubah config yang sedang berjalan.
  fs.writeFileSync(configFile, '{not-json', 'utf8');
  assert.equal(loadRuntimeConfig().loaded, false);
  assert.equal(config.prefix, '!');
  fs.writeFileSync(configFile, JSON.stringify({ prefix: 'dua kata' }), 'utf8');
  assert.equal(loadRuntimeConfig().loaded, false);
  assert.equal(config.prefix, '!');

  // Reset menghapus override dan kembali ke .env.
  const reset = resetRuntimeConfig();
  assert.equal(reset.ok, true);
  assert.equal(fs.existsSync(configFile), false);
  assert.equal(config.prefix, envBase.prefix);
  assert.equal(config.name, envBase.name);
  assert.equal(config.accentColor, envBase.accentColor);
  assert.equal(config.color, Number.parseInt(envBase.accentColor, 16));
  assert.deepEqual(config.buttons, envBase.buttons);
  const envLinks = [envBase.website, envBase.support]
    .filter((link) => link.url)
    .map((link) => ({ label: link.label, url: link.url }));
  assert.deepEqual(config.links, envLinks);

  // applyPresence memakai activity terbaru dari config.
  const presenceCalls = [];
  applyEditableConfig({ ...getEnvConfig(), activity: 'Tes Presence' });
  applyPresence({ user: { setPresence: (payload) => presenceCalls.push(payload) } });
  assert.deepEqual(presenceCalls, [
    { activities: [{ name: 'Tes Presence', type: ActivityType.Listening }] },
  ]);
  applyPresence({ user: null });
  applyPresence(null);
  applyEditableConfig(getEnvConfig());

  // ---------- HTTP API ----------
  const apiKey = 'test-dashboard-secret-key-1234567890';
  const port = await getFreePort();
  process.env.DASHBOARD_API_KEY = apiKey;
  process.env.DASHBOARD_PORT = String(port);
  process.env.DASHBOARD_HOST = '127.0.0.1';

  function makeApiClient(index, { ready, guildIds, players = [], nodeState = 1 }) {
    const presence = [];
    return {
      token: `bot-token-secret-${index}`,
      __token: `bot-token-secret-${index}`,
      user: {
        id: `100000000000000000${index}`,
        tag: `tera${index}#000${index}`,
        username: `tera${index}`,
        displayAvatarURL: () => `https://cdn.discordapp.com/avatars/${index}.png`,
        setPresence: (payload) => presence.push(payload),
      },
      __presence: presence,
      isReady: () => ready,
      uptime: 123456,
      ws: { ping: 40 + index },
      guilds: { cache: new Map(guildIds.map((id) => [id, { id }])) },
      kazagumo: {
        players: new Map(players.map((player) => [player.guildId, player])),
        shoukaku: { nodes: new Map([['node-test', { state: nodeState }]]) },
      },
    };
  }

  const apiClients = [
    makeApiClient(1, {
      ready: true,
      guildIds: ['g1', 'g2'],
      players: [{ guildId: 'g1', queue: { current: { title: 'Lagu A' } } }],
    }),
    makeApiClient(2, {
      ready: true,
      guildIds: ['g1'],
      players: [{ guildId: 'g1', queue: { current: { title: 'Lagu B' } } }],
    }),
    makeApiClient(3, { ready: false, guildIds: ['g3'] }),
  ];

  const server = startDashboardServer({ clients: apiClients, registry });
  assert.ok(server, 'API server harus aktif saat DASHBOARD_API_KEY diisi');
  await new Promise((resolvePromise, rejectPromise) => {
    if (server.listening) return resolvePromise();
    server.once('error', rejectPromise);
    server.once('listening', resolvePromise);
  });

  const base = `http://127.0.0.1:${port}`;
  const auth = { Authorization: `Bearer ${apiKey}` };
  const jsonHeaders = { ...auth, 'Content-Type': 'application/json' };

  async function fetchJson(url, options = {}) {
    // Cegah fetch baseline mengikuti redirect.
    const res = await fetch(url, { redirect: 'manual', ...options });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    return { status: res.status, data, text, headers: res.headers };
  }

  try {
    // Auth & endpoint publik.
    const health = await fetchJson(`${base}/api/health`);
    assert.equal(health.status, 200);
    assert.equal(health.data.ok, true);

    const rootRes = await fetchJson(`${base}/`);
    assert.equal(rootRes.status, 200);

    const noAuth = await fetchJson(`${base}/api/status`);
    assert.equal(noAuth.status, 401);
    const badAuth = await fetchJson(`${base}/api/status`, {
      headers: { Authorization: 'Bearer key-salah' },
    });
    assert.equal(badAuth.status, 401);
    const noAuthConfig = await fetchJson(`${base}/api/config`);
    assert.equal(noAuthConfig.status, 401);

    const statusRes = await fetchJson(`${base}/api/status`, { headers: auth });
    assert.equal(statusRes.status, 200);
    const status = statusRes.data;
    assert.equal(status.ok, true);
    assert.equal(status.prefix, config.prefix);
    assert.equal(status.botName, config.name);
    assert.equal(status.commandCount, registry.all().length);
    assert.equal(status.bots.length, 3);
    assert.equal(status.bots[0].id, apiClients[0].user.id);
    assert.equal(status.bots[0].ready, true);
    assert.equal(status.bots[2].ready, false);
    assert.equal(status.bots[0].guilds, 2);
    assert.equal(status.bots[0].players, 1);
    assert.equal(status.bots[0].ping, 41);
    assert.deepEqual(status.bots[0].nowPlaying, ['Lagu A']);
    assert.match(status.bots[0].avatar, /^https:\/\//);
    assert.deepEqual(status.totals, {
      bots: 3,
      ready: 2,
      guilds: 3,
      sessions: 2,
      playing: 2,
    });
    assert.deepEqual(status.lavalink.nodes, [{ name: 'node-test', connected: true }]);
    assert.equal(status.lavalink.connected, 1);
    assert.equal(status.meta.persisted, false);
    // Jangan pernah membocorkan rahasia ke dashboard.
    assert.ok(!statusRes.text.includes(apiKey));
    assert.ok(!statusRes.text.includes('bot-token-secret'));
    assert.ok(!statusRes.text.includes('youshallnotpass'));

    const cfgRes = await fetchJson(`${base}/api/config`, { headers: auth });
    assert.equal(cfgRes.status, 200);
    assert.equal(cfgRes.data.config.prefix, config.prefix);
    assert.deepEqual(
      Object.keys(cfgRes.data.config.buttons),
      Object.keys(DEFAULT_BUTTONS)
    );

    // PUT config: tersimpan ke file, diterapkan live, presence diperbarui.
    const putRes = await fetchJson(`${base}/api/config`, {
      method: 'PUT',
      headers: jsonHeaders,
      body: JSON.stringify({
        prefix: '?',
        name: 'Tera API',
        description: 'Bot tes dashboard',
        activity: '?help | Test',
        header: 'https://example.com/banner.png',
        avatar: 'https://example.com/avatar.png',
        accentColor: '#ABCDEF',
        website: { label: 'Situs', url: 'https://example.com' },
        support: { label: 'Support', url: '' },
        buttons: { ...envBase.buttons, pause: 'Pause!', stop: 'Stop!' },
        autoplay: false,
        defaultVolume: 55,
        playerUpdateMs: 4000,
      }),
    });
    assert.equal(putRes.status, 200);
    assert.equal(putRes.data.ok, true);
    assert.equal(putRes.data.meta.persisted, true);
    assert.equal(putRes.data.config.prefix, '?');
    assert.equal(putRes.data.config.accentColor, 'abcdef');
    assert.equal(putRes.data.config.website.url, 'https://example.com');
    assert.equal(putRes.data.config.support.url, '');
    assert.equal(putRes.data.config.buttons.pause, 'Pause!');
    assert.equal(putRes.data.config.autoplay, false);
    assert.equal(putRes.data.config.defaultVolume, 55);
    assert.equal(putRes.data.config.playerUpdateMs, 4000);
    assert.equal(config.prefix, '?');
    assert.equal(config.color, 0xabcdef);
    assert.equal(config.header, 'https://example.com/banner.png');
    assert.deepEqual(config.links, [{ label: 'Situs', url: 'https://example.com' }]);
    assert.equal(config.autoplay, false);
    for (const client of apiClients) {
      assert.equal(client.__presence.length, 1);
      assert.deepEqual(client.__presence[0], {
        activities: [{ name: '?help | Test', type: ActivityType.Listening }],
      });
    }
    const statusAfter = await fetchJson(`${base}/api/status`, { headers: auth });
    assert.equal(statusAfter.data.prefix, '?');
    assert.equal(statusAfter.data.botName, 'Tera API');
    assert.equal(statusAfter.data.meta.persisted, true);

    // POST config = patch parsial; field lain dipertahankan.
    const postRes = await fetchJson(`${base}/api/config`, {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify({ defaultVolume: 120 }),
    });
    assert.equal(postRes.status, 200);
    assert.equal(postRes.data.config.defaultVolume, 120);
    assert.equal(postRes.data.config.prefix, '?');
    assert.equal(postRes.data.config.name, 'Tera API');
    assert.equal(postRes.data.config.buttons.pause, 'Pause!');
    assert.equal(config.defaultVolume, 120);

    // Payload invalid ditolak tanpa mengubah config/file/presence.
    for (const [payload, expected] of [
      [{ prefix: 'a b' }, /Prefix/],
      [{ accentColor: 'xyz' }, /Warna aksen/],
      [{ website: { label: 'Situs', url: 'ftp://example.com' } }, /URL Tombol Website/],
      [{ defaultVolume: 300 }, /Volume default/],
      [{ playerUpdateMs: 1000 }, /Interval update panel/],
      [{ buttons: { pause: '' } }, /Label tombol pause/],
      [{ autoplay: 'nope' }, /Autoplay/],
    ]) {
      const res = await fetchJson(`${base}/api/config`, {
        method: 'PUT',
        headers: jsonHeaders,
        body: JSON.stringify(payload),
      });
      assert.equal(res.status, 400, `payload invalid harus 400: ${JSON.stringify(payload)}`);
      assert.equal(res.data.ok, false);
      assert.ok(res.data.errors.some((message) => expected.test(message)));
    }
    assert.equal(config.prefix, '?');
    assert.equal(config.defaultVolume, 120);
    for (const client of apiClients) assert.equal(client.__presence.length, 2);

    const badJson = await fetchJson(`${base}/api/config`, {
      method: 'PUT',
      headers: jsonHeaders,
      body: '{bad-json',
    });
    assert.equal(badJson.status, 400);
    assert.match(badJson.data.error, /bukan JSON valid/);

    const bigBody = JSON.stringify({ prefix: '?', padding: 'x'.repeat(70 * 1024) });
    const tooBig = await fetchJson(`${base}/api/config`, {
      method: 'PUT',
      headers: jsonHeaders,
      body: bigBody,
    });
    assert.equal(tooBig.status, 413);
    assert.match(tooBig.data.error, /terlalu besar/);

    const wrongMethod = await fetchJson(`${base}/api/status`, {
      method: 'PUT',
      headers: jsonHeaders,
      body: '{}',
    });
    assert.equal(wrongMethod.status, 405);
    assert.equal(wrongMethod.headers.get('allow'), 'GET');

    const unknown = await fetchJson(`${base}/api/tidak-ada`, { headers: auth });
    assert.equal(unknown.status, 404);

    // DELETE config = kembali ke .env.
    const delRes = await fetchJson(`${base}/api/config`, { method: 'DELETE', headers: auth });
    assert.equal(delRes.status, 200);
    assert.equal(delRes.data.config.prefix, envBase.prefix);
    assert.equal(delRes.data.config.autoplay, envBase.autoplay);
    assert.equal(delRes.data.config.defaultVolume, envBase.defaultVolume);
    assert.equal(delRes.data.config.playerUpdateMs, envBase.playerUpdateMs);
    assert.equal(delRes.data.meta.persisted, false);
    assert.equal(fs.existsSync(configFile), false);
    for (const client of apiClients) {
      assert.equal(client.__presence.length, 3);
      assert.deepEqual(client.__presence[2], {
        activities: [{ name: envBase.activity, type: ActivityType.Listening }],
      });
    }
  } finally {
    await new Promise((resolvePromise) => {
      server.close(resolvePromise);
      server.closeAllConnections?.();
    });
  }
} finally {
  for (const [key, value] of Object.entries(prevDashboardEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  applyEditableConfig(getEnvConfig());
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

console.log('SELFTEST OK');
