function readyInGuild(clients, guildId) {
  return clients.filter((c) => c.isReady?.() && c.guilds?.cache?.has(guildId));
}

function leastLoaded(candidates) {
  return candidates.reduce((best, c) =>
    (c.kazagumo?.players?.size ?? 0) < (best.kazagumo?.players?.size ?? 0) ? c : best
  );
}

// Player yang benar-benar memegang sesi voice di guild ini (bukan sisa stop/disconnect).
export function activePlayer(client, guildId) {
  const player = client?.kazagumo?.players?.get(guildId);
  if (!player) return null;
  if (player.data?.get?.('stopped')) return null;
  if (!player.voiceId) return null;
  return player;
}

export function pickBot(clients, guildId) {
  if (!clients.length) return null;
  const active = clients.filter((c) => c.isReady());
  const pool = active.length ? active : clients;
  const inGuild = pool.filter((c) => c.guilds.cache.has(guildId));
  const candidates = inGuild.length ? inGuild : pool;
  return leastLoaded(candidates);
}

// Backward-compatible helper: prioritaskan bot yang sudah memegang sesi,
// lalu bot dengan beban player paling sedikit.
export function clientFor(clients, guildId, voiceId = null) {
  const inGuild = readyInGuild(clients, guildId);
  if (!inGuild.length) return null;

  if (voiceId) {
    const sameVoice = inGuild.find((c) => activePlayer(c, guildId)?.voiceId === voiceId);
    if (sameVoice) return sameVoice;
  }

  const owner = inGuild.find((c) => activePlayer(c, guildId));
  if (owner) return owner;

  return leastLoaded(inGuild);
}

/**
 * Pilih SATU bot yang berhak menangani command di guild/voice channel tertentu.
 *
 * routing:
 * - 'session' : butuh player yang sudah ada di voice channel user.
 * - 'create'  : play/join; pakai bot yang sudah di voice user, atau bot yang masih free.
 * - 'active'  : stop/leave/autoplay; owner voice user, atau satu-satunya sesi bila user keluar voice.
 * - 'any'     : help; satu bot saja yang menjawab (utamakan owner voice / bot free).
 */
export function routeCommand(
  clients,
  guildId,
  { routing = 'any', voiceId = null, channelId = null } = {}
) {
  const inGuild = readyInGuild(clients, guildId);
  if (!inGuild.length) return { client: null, reason: 'no-bot' };

  const owner = voiceId
    ? inGuild.find((c) => activePlayer(c, guildId)?.voiceId === voiceId) ?? null
    : null;
  const fallback = leastLoaded(inGuild);

  if (routing === 'session') {
    return owner
      ? { client: owner, reason: 'owner' }
      : { client: fallback, reason: 'no-session' };
  }

  if (routing === 'create') {
    if (owner) return { client: owner, reason: 'owner' };
    if (!voiceId) return { client: fallback, reason: 'no-voice' };

    const free = inGuild.filter((c) => !activePlayer(c, guildId));
    const online = free.filter(c => c.kazagumo?.shoukaku?.getIdealNode?.());
    if (online.length) return { client: leastLoaded(online), reason: 'free' };
    if (free.length) return { client: leastLoaded(free), reason: 'free' };

    return { client: fallback, reason: 'all-busy' };
  }

  if (routing === 'active') {
    if (owner) return { client: owner, reason: 'owner' };

    // User sedang di voice channel lain yang tidak punya bot -> jangan ganggu sesi channel lain.
    if (voiceId) return { client: fallback, reason: 'no-session' };

    const active = inGuild.filter((c) => activePlayer(c, guildId));
    if (active.length === 1) return { client: active[0], reason: 'owner' };
    if (active.length > 1) {
      const byChannel = active.find((c) => {
        const player = activePlayer(c, guildId);
        return (
          player.textId === channelId ||
          player.data?.get?.('panel')?.channelId === channelId
        );
      });
      if (byChannel) return { client: byChannel, reason: 'owner' };
      return { client: fallback, reason: 'ambiguous-session' };
    }
    return { client: fallback, reason: 'no-session' };
  }

  // routing === 'any'
  if (owner) return { client: owner, reason: 'owner' };
  const free = inGuild.filter((c) => !activePlayer(c, guildId));
  const pool = free.length ? free : inGuild;
  return { client: leastLoaded(pool), reason: free.length ? 'free' : 'fallback' };
}

export function stats(clients) {
  return clients.map((c) => ({
    tag: c.user?.tag ?? 'unknown',
    id: c.user?.id ?? '-',
    guilds: c.guilds.cache.size,
    players: c.kazagumo ? c.kazagumo.players.size : 0,
  }));
}
