import { Constants } from 'shoukaku';

export function readNodes(env) {
  let nodes;
  if (env.LAVALINK_NODES?.trim()) {
    try {
      nodes = JSON.parse(env.LAVALINK_NODES);
    } catch {
      throw new Error('LAVALINK_NODES harus JSON valid. Lihat .env.example.');
    }
  } else {
    nodes = [{
      name: env.LAVA_NAME || 'vinster-shared',
      url: env.LAVA_URL || 'freelavalinkvinster.in:9018',
      auth: env.LAVA_AUTH ?? 'youshallnotpass',
      secure: env.LAVA_SECURE === 'true',
    }];
  }
  if (!Array.isArray(nodes) || !nodes.length) throw new Error('Isi minimal satu node Lavalink.');
  const names = new Set();
  const hosts = new Set();
  return nodes.map((item, i) => {
    const { name, url, auth, secure } = item ?? {};
    if (typeof name !== 'string' || !name.trim() || names.has(name.trim()) ||
        typeof url !== 'string' || !/^(?:[\w.-]+|\[[\da-f:]+\]):\d{1,5}$/i.test(url) ||
        !Number(url.split(':').at(-1)) || Number(url.split(':').at(-1)) > 65535 || hosts.has(url.toLowerCase()) ||
        typeof auth !== 'string' || !auth.trim() || typeof secure !== 'boolean') {
      throw new Error(`Node Lavalink #${i + 1}: cek name unik, url host:port unik, auth dan secure (boolean).`);
    }
    names.add(name.trim());
    hosts.add(url.toLowerCase());
    return { name: name.trim(), url, auth, secure };
  });
}

export const connected = node => node?.state === Constants.State.CONNECTED;

export function resolverFor(providers, balanced) {
  return nodes => {
    const available = providers.map(p => nodes.get(p.name)).filter(connected);
    if (balanced) available.sort((a, b) => a.penalties - b.penalties);
    return available[0];
  };
}

export function monitorNodes(client, providers) {
  const manager = client.kazagumo.shoukaku;
  const moving = new Set();
  const pending = new WeakSet();
  const log = (name, detail) => console.log(`[Lavalink:${client.user?.tag ?? 'bot'}:${name}] ${detail}`);

  // Shoukaku 4.3 removes exhausted nodes. Re-add only missing providers, never
  // start a second connection while the library is still reconnecting.
  function recover() {
    if (!manager.id || !client.isReady()) return;
    for (const provider of providers) {
      if (!manager.nodes.has(provider.name)) manager.addNode(provider);
    }
    for (const player of manager.players.values()) {
      if ((connected(player.node) && !pending.has(player)) || moving.has(player)) continue;
      const target = manager.getIdealNode();
      if (!target) continue;
      restore(player, target);
    }
  }

  async function restore(player, target) {
    const old = player.node;
    moving.add(player);
    try {
      // move() requires DELETE on the failed host. Resume on the replacement
      // instead when the original socket is already down.
      player.node = target;
      await player.resume();
      pending.delete(player);
      log(target.name, `Sesi ${player.guildId} dipulihkan`);
    } catch (err) {
      player.node = old;
      pending.add(player);
      log(target.name, `Pemulihan gagal: ${err.message}`);
    } finally {
      moving.delete(player);
    }
  }

  manager.on('error', (name, err) => log(name, `${err?.code ?? 'Error'}: ${err?.message ?? 'koneksi gagal'}`));
  manager.on('close', (name, code) => log(name, `Socket ditutup (${code})`));
  manager.on('reconnecting', (name, _, seconds) => log(name, `Coba lagi dalam ${seconds}s`));
  manager.on('ready', (name, resumed) => {
    log(name, 'Terhubung');
    const node = manager.nodes.get(name);
    if (!resumed) {
      for (const player of manager.players.values()) {
        if (player.node === node && !moving.has(player)) restore(player, node);
      }
    }
    recover();
  });
  const timer = setInterval(recover, 10000);
  timer.unref();
  return () => clearInterval(timer);
}

export async function searchAudio(client, player, query, requester) {
  const k = client.kazagumo;
  const manager = k.shoukaku;
  if (!manager) return k.search(query, { requester });
  const available = [...manager.nodes.values()].filter(connected);
  if (!available.length) throw new Error('Belum ada koneksi Lavalink. Coba lagi sebentar.');
  available.sort((a, b) => Number(b === player.shoukaku.node) - Number(a === player.shoukaku.node));
  let lastError;
  for (const node of available) {
    try {
      const result = await k.search(query, { requester, nodeName: node.name });
      if (result.tracks.length) return result;
    } catch (err) {
      lastError = err;
    }
  }
  if (lastError) throw lastError;
  return { tracks: [] };
}
