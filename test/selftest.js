import assert from 'node:assert/strict';
import { ComponentType, MessageFlags } from 'discord.js';
import { resolve } from '../src/commands/registry.js';
import { parseTime } from '../src/ui/helpers.js';
import { registerAll } from '../src/commands/index.js';
import { config } from '../src/config.js';
import {
  handlePlayerEmpty,
  initSession,
  recordTrack,
  setAutoplay,
  stopPlayer,
} from '../src/playback.js';
import { clientFor } from '../src/rotation.js';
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

// ---- multi-bot owner selection prefers bot with active player ----
const botA = {
  isReady: () => true,
  guilds: { cache: new Map([['g1', {}]]) },
  kazagumo: { players: new Map() },
};
const botB = {
  isReady: () => true,
  guilds: { cache: new Map([['g1', {}]]) },
  kazagumo: { players: new Map([['g1', {}]]) },
};
assert.equal(clientFor([botA, botB], 'g1'), botB);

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

console.log('SELFTEST OK');
