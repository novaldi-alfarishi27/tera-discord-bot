export function pickBot(clients, guildId) {
  if (!clients.length) return null;
  const active = clients.filter((c) => c.isReady());
  const pool = active.length ? active : clients;
  const inGuild = pool.filter((c) => c.guilds.cache.has(guildId));
  const candidates = inGuild.length ? inGuild : pool;
  const leastGuilds = candidates.reduce((best, c) =>
    c.guilds.cache.size < best.guilds.cache.size ? c : best
  );
  return leastGuilds;
}

export function clientFor(clients, guildId) {
  const inGuild = clients.filter((c) => c.isReady() && c.guilds.cache.has(guildId));
  if (!inGuild.length) return null;
  const owner = inGuild.find(c => c.kazagumo.players.has(guildId));
  if (owner) return owner;
  return inGuild.reduce((best, c) =>
    c.kazagumo.players.size < best.kazagumo.players.size ? c : best
  );
}

export function stats(clients) {
  return clients.map((c) => ({
    tag: c.user?.tag ?? 'unknown',
    id: c.user?.id ?? '-',
    guilds: c.guilds.cache.size,
    players: c.kazagumo ? c.kazagumo.players.size : 0,
  }));
}
