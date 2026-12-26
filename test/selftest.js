import assert from 'node:assert/strict';
import { EventEmitter, once } from 'node:events';
import { ComponentType, MessageFlags } from 'discord.js';
import { resolve } from '../src/commands/registry.js';
import { parseTime } from '../src/ui/helpers.js';
import { registerAll } from '../src/commands/index.js';
import { config } from '../src/config.js';
import { readNodes, resolverFor, searchAudio, monitorNodes } from '../src/lavalink.js';
import { startDashboardServer } from '../src/dashboardServer.js';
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
import { helpPayload } from '../src/ui/helpView.js';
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

// Multi-provider: priority must survive a node being removed and re-added.
const providers = ['primary', 'backup'].map(name => ({
  name, url: `${name}.example:443`, auth: 'test-secret', secure: true,
}));
assert.deepEqual(readNodes({ LAVALINK_NODES: JSON.stringify(providers) }), providers);
assert.equal(readNodes({ LAVA_URL: 'single.example:2333' })[0].url, 'single.example:2333');
for (const invalid of ['[', '[]', JSON.stringify([providers[0], providers[0]]),
  JSON.stringify([{ ...providers[0], secure: 'false' }])]) {
  assert.throws(() => readNodes({ LAVALINK_NODES: invalid }));
}
const primary = { name: 'primary', state: 1, penalties: 40 };
const backup = { name: 'backup', state: 1, penalties: 5 };
const manager = new EventEmitter();
manager.id = 'bot';
manager.nodes = new Map([['backup', backup], ['primary', primary]]);
manager.getIdealNode = () => resolverFor(providers, false)(manager.nodes);
assert.equal(manager.getIdealNode(), primary);
assert.equal(resolverFor(providers, true)(manager.nodes), backup);
const audioBot = makeBot('audio');
audioBot.kazagumo.shoukaku = manager;
const calls = [];
audioBot.kazagumo.search = async (_, { nodeName }) => {
  calls.push(nodeName);
  return { tracks: nodeName === 'backup' ? [{ title: 'found' }] : [] };
};
let restored = 0;
const audio = { node: primary, guildId: 'g1', async resume() { restored++; } };
manager.players = new Map([['g1', audio]]);
const session = makeSession('vc1');
session.shoukaku = audio;
const result = await searchAudio(audioBot, session, 'query', {});
assert.equal(result.tracks[0].title, 'found');
assert.deepEqual(calls, ['primary', 'backup']);
primary.state = 3;
assert.equal(manager.getIdealNode(), backup);
const stopMonitor = monitorNodes(audioBot, providers);
manager.emit('error', 'primary', new Error('mock disconnect'));
manager.emit('ready', 'backup', false);
await new Promise(resolve => setImmediate(resolve));
assert.equal(audio.node, backup);
assert.equal(restored, 1);
stopMonitor();
const offline = makeBot('offline');
offline.kazagumo.shoukaku = { nodes: new Map(), getIdealNode: () => undefined };
assert.equal(routeCommand([offline, audioBot], 'g1', { routing: 'create', voiceId: 'vc1' }).client, audioBot);
audioBot.kazagumo.players.set('g1', session);
config.nodes = providers;
process.env.DASHBOARD_HOST = '127.0.0.1';
process.env.DASHBOARD_API_KEY = 'local-test';
const server = startDashboardServer({ clients: [offline, audioBot], registry, listenPort: 0 });
await once(server, 'listening');
try {
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const headers = { Authorization: 'Bearer local-test' };
  assert.equal((await fetch(`${base}/health`)).status, 200);
  assert.equal((await fetch(`${base}/status`)).status, 401);
  const status = await (await fetch(`${base}/status`, { headers })).json();
  assert.equal(status.lavalink.connected, 1);
  assert.deepEqual(status.lavalink.nodes[1].connections, [false, true]);
  assert.equal(status.lavalink.nodes[1].sessions, 1);
  assert.equal(status.totals.guilds, 1);
  assert.doesNotMatch(JSON.stringify(status), /test-secret|local-test/);
  for (const method of ['GET', 'PUT', 'POST', 'DELETE']) {
    assert.equal((await fetch(`${base}/config`, { method, headers })).status, 404);
  }
  assert.equal((await fetch(`${base}/status`, { method: 'PUT', headers })).status, 405);
} finally {
  server.close();
}
console.log('SELFTEST OK');
