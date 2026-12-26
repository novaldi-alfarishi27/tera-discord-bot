import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { config } from './config.js';
import {
  getEditableConfig,
  resetRuntimeConfig,
  runtimeConfigLocation,
  saveRuntimeConfig,
} from './runtimeConfig.js';
import { applyPresence } from './events/ready.js';

const MAX_BODY_BYTES = 64 * 1024;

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

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        // Tetap konsumsi body sampai habis supaya koneksi tidak diputus sebelum
        // balasan 413 terkirim ke client.
        tooLarge = true;
        chunks.length = 0;
        return;
      }
      if (!tooLarge) chunks.push(chunk);
    });
    req.on('end', () => {
      if (tooLarge) {
        reject(Object.assign(new Error('Body request terlalu besar.'), { statusCode: 413 }));
        return;
      }
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(Object.assign(new Error('Body request bukan JSON valid.'), { statusCode: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function buildStatus(clients, registry) {
  const bots = clients.map((client, index) => {
    const user = client.user;
    const ready = Boolean(client.isReady?.());
    const players = client.kazagumo?.players;
    const playerList = players ? [...players.values()] : [];
    const ping = client.ws?.ping;
    const nowPlaying = playerList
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

  const nodes = [];
  const seenNodes = new Set();
  for (const client of clients) {
    const nodeMap = client.kazagumo?.shoukaku?.nodes;
    if (!nodeMap || typeof nodeMap[Symbol.iterator] !== 'function') continue;
    for (const [name, node] of nodeMap) {
      if (seenNodes.has(name)) continue;
      seenNodes.add(name);
      // Shoukaku Constants.State.CONNECTED === 1
      nodes.push({ name, connected: node?.state === 1 });
    }
  }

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
      nodes,
      connected: nodes.filter((node) => node.connected).length,
    },
    meta: {
      uptimeSeconds: Math.floor(process.uptime()),
      node: process.version,
      persisted: fs.existsSync(runtimeConfigLocation()),
      configVersion: 1,
    },
  };
}

export function startDashboardServer({ clients, registry } = {}) {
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
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';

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

      if (pathname === '/api/config' && req.method === 'GET') {
        return sendJson(res, 200, {
          ok: true,
          config: getEditableConfig(),
          meta: {
            persisted: fs.existsSync(runtimeConfigLocation()),
          },
        });
      }

      if (pathname === '/api/config' && (req.method === 'PUT' || req.method === 'POST')) {
        const body = await readJsonBody(req);
        const result = saveRuntimeConfig(body);
        if (!result.ok) {
          return sendJson(res, 400, { ok: false, errors: result.errors });
        }
        for (const client of clients ?? []) applyPresence(client);
        return sendJson(res, 200, {
          ok: true,
          config: result.config,
          meta: { persisted: fs.existsSync(runtimeConfigLocation()) },
        });
      }

      if (pathname === '/api/config' && req.method === 'DELETE') {
        const result = resetRuntimeConfig();
        if (!result.ok) {
          return sendJson(res, 500, { ok: false, errors: result.errors });
        }
        for (const client of clients ?? []) applyPresence(client);
        return sendJson(res, 200, {
          ok: true,
          config: result.config,
          meta: { persisted: fs.existsSync(runtimeConfigLocation()) },
        });
      }

      if (pathname === '/api/status' || pathname === '/api/config') {
        res.setHeader('Allow', pathname === '/api/status' ? 'GET' : 'GET, PUT, POST, DELETE');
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

  server.listen(port, host, () => {
    console.log(`[dashboard] API aktif di http://${host}:${port} (Bearer auth aktif)`);
  });

  return server;
}
