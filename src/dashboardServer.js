import http from 'node:http';
import crypto from 'node:crypto';
import { config } from './config.js';
import { connected } from './lavalink.js';

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

function sendText(res, status, text) {
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(text);
}

function isAuthorized(req, apiKey) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const provided = Buffer.from(token);
  const expected = Buffer.from(apiKey);
  return provided.length === expected.length && crypto.timingSafeEqual(provided, expected);
}

function buildStatus(clients, registry) {
  const bots = clients.map((client, index) => {
    const user = client.user;
    const ready = Boolean(client.isReady?.());
    const players = client.kazagumo?.players;
    const playerList = players ? [...players.values()] : [];
    const ping = client.ws?.ping;
    const nowPlaying = playerList
      .filter(player => !player.paused)
      .map((player) => player.queue?.current?.title)
      .filter(Boolean);

    return {
      index: index + 1,
      ready,
      id: user?.id ?? null,
      tag: user?.tag ?? `Bot ${index + 1}`,
      username: user?.username ?? null,
      avatar: user?.displayAvatarURL?.({ extension: 'png', size: 256 }) ?? null,
      guilds: client.guilds?.cache?.size ?? 0,
      players: playerList.length,
      playing: nowPlaying.length,
      nowPlaying: nowPlaying.slice(0, 5),
      ping: Number.isFinite(ping) && ping >= 0 ? ping : null,
      uptimeSeconds:
        Number.isFinite(client.uptime) && client.uptime > 0
          ? Math.floor(client.uptime / 1000)
          : null,
    };
  });

  const guildIds = new Set();
  for (const client of clients) {
    for (const id of client.guilds?.cache?.keys?.() ?? []) guildIds.add(id);
  }

  const nodes = config.nodes.map(({ name }) => {
    const connections = clients.map(c => connected(c.kazagumo.shoukaku.nodes.get(name)));
    const sessions = clients.reduce((sum, c) => sum + [...c.kazagumo.players.values()]
      .filter(p => p.shoukaku?.node?.name === name).length, 0);
    return { name, connections, connected: connections.some(Boolean), sessions };
  });

  return {
    ok: true,
    now: Date.now(),
    botName: config.name,
    prefix: config.prefix,
    commandCount: registry?.all?.().length ?? null,
    bots,
    totals: {
      bots: bots.length,
      ready: bots.filter((bot) => bot.ready).length,
      guilds: guildIds.size,
      sessions: bots.reduce((sum, bot) => sum + bot.players, 0),
      playing: bots.reduce((sum, bot) => sum + bot.playing, 0),
    },
    lavalink: {
      mode: config.balanced ? 'balanced' : 'priority',
      nodes,
      connected: nodes.filter((node) => node.connected).length,
    },
    meta: {
      uptimeSeconds: Math.floor(process.uptime()),
    },
  };
}

export function startDashboardServer({ clients, registry, listenPort } = {}) {
  const apiKey = (process.env.DASHBOARD_API_KEY || '').trim();
  if (!apiKey) {
    console.log('[dashboard] DASHBOARD_API_KEY belum diisi; API dashboard tidak aktif.');
    return null;
  }

  const rawPort =
    process.env.DASHBOARD_PORT || process.env.SERVER_PORT || process.env.PORT || '3001';
  const port = Number.parseInt(rawPort, 10);
  if (!Number.isFinite(port) || port < 1 || port > 65535) {
    console.error(`[dashboard] Port tidak valid: ${rawPort}`);
    return null;
  }
  const host = process.env.DASHBOARD_HOST || '0.0.0.0';

  const server = http.createServer(async (req, res) => {
    const pathname = req.url.split('?')[0].replace(/\/+$/, '') || '/';

    if (req.method === 'GET' && pathname === '/') {
      return sendText(res, 200, 'Tera Bot Dashboard API');
    }

    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, service: 'tera-dashboard-api' });
    }

    if (!pathname.startsWith('/api/')) {
      return sendJson(res, 404, { ok: false, error: 'Endpoint tidak ditemukan.' });
    }

    if (!isAuthorized(req, apiKey)) {
      return sendJson(res, 401, { ok: false, error: 'Unauthorized: API key salah atau tidak ada.' });
    }

    try {
      if (pathname === '/api/status' && req.method === 'GET') {
        return sendJson(res, 200, buildStatus(clients ?? [], registry));
      }

      if (pathname === '/api/status') {
        res.setHeader('Allow', 'GET');
        return sendJson(res, 405, { ok: false, error: 'Method tidak didukung.' });
      }

      return sendJson(res, 404, { ok: false, error: 'Endpoint tidak ditemukan.' });
    } catch (err) {
      const statusCode = Number.isInteger(err?.statusCode) ? err.statusCode : 500;
      return sendJson(res, statusCode, {
        ok: false,
        error: statusCode === 500 ? `Kesalahan server bot: ${err.message}` : err.message,
      });
    }
  });

  server.on('error', (err) => {
    console.error(`[dashboard] Server API gagal: ${err.message}`);
  });

  server.listen(listenPort ?? port, host, () => {
    console.log(`[dashboard] API aktif di http://${host}:${server.address().port} (Bearer auth aktif)`);
  });

  return server;
}
