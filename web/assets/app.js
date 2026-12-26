const ICONS = {
  bots: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 8V4M9 13h.01M15 13h.01M9 19v2M15 19v2M2 13v2M22 13v2"/></svg>`,
  servers: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="6" rx="2"/><rect x="3" y="14" width="18" height="6" rx="2"/><path d="M7 7h.01M7 17h.01"/></svg>`,
  sessions: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>`,
  lavalink: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h3l2-7 4 14 2-7h5"/></svg>`,
  headphones: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="2" y="14" width="5" height="7" rx="2"/><rect x="17" y="14" width="5" height="7" rx="2"/></svg>`,
};

const $ = (selector, root = document) => root.querySelector(selector);
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char];
  });
}

function safeHttpUrl(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.href;
  } catch {
    return null;
  }
}

function formatUptime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '—';
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}h ${hours}j`;
  if (hours > 0) return `${hours}j ${minutes}m`;
  return minutes ? `${minutes}m` : `${seconds} detik`;
}

const root = $('#view-root');
const refresh = $('#refresh-btn');
let lastUpdate;

function stat(icon, label, value, detail) {
  return `<article class="card stat-card">
    <div class="stat-top"><span class="stat-label">${label}</span><span class="stat-icon">${ICONS[icon]}</span></div>
    <strong class="stat-value">${esc(value)}</strong><span class="stat-sub">${esc(detail)}</span>
  </article>`;
}

function botCard(bot) {
  const avatar = safeHttpUrl(bot.avatar);
  return `<article class="bot-card card ${bot.ready ? 'online' : 'offline'}">
    <div class="bot-head">
      <div class="bot-avatar-wrap">${avatar ? `<img class="bot-avatar" src="${esc(avatar)}" alt="">` : `<div class="bot-avatar-fallback">${esc(bot.index)}</div>`}<span class="status-dot"></span></div>
      <div class="bot-title"><h4>${esc(bot.tag)}</h4><p>${esc(formatUptime(bot.uptimeSeconds))}</p></div>
      <span class="badge ${bot.ready ? 'badge-ok' : 'badge-off'}">${bot.ready ? 'Online' : 'Offline'}</span>
    </div>
    <div class="bot-metrics">
      <div><span>Server</span><strong>${esc(bot.guilds)}</strong></div>
      <div><span>Sesi</span><strong>${esc(bot.players)}</strong></div>
      <div><span>Ping</span><strong>${bot.ping == null ? '—' : `${esc(bot.ping)} ms`}</strong></div>
    </div>
    <div class="bot-now"><span>Sedang diputar</span><p>${esc(bot.nowPlaying?.[0] || '—')}</p></div>
  </article>`;
}

function providerCard(node, bots) {
  const details = node.connections?.map((online, i) => `<div class="kv-row">
    <span>${esc(bots[i]?.tag)}</span><strong><i class="dot ${online ? 'dot-ok' : 'dot-off'}"></i>${online ? 'Terhubung' : 'Terputus'}</strong>
  </div>`).join('');
  return `<article class="card info-card"><h3>${ICONS.lavalink}${esc(node.name)}</h3>
    <p>${details ? `${node.connections.filter(Boolean).length}/${bots.length} koneksi · ${esc(node.sessions)} sesi` : node.connected ? 'Terhubung' : 'Terputus'}</p>
    <div class="kv-list">${details ?? ''}</div></article>`;
}

function render({ bots, totals: t, lavalink, meta }) {
  const mode = { priority: 'Urutan prioritas', balanced: 'Berdasarkan beban' }[lavalink.mode];
  root.innerHTML = `<div class="view-stack">
    <section class="stats-grid">
      ${stat('bots', 'Bot online', `${t.ready}/${t.bots}`, 'Terhubung ke Discord')}
      ${stat('servers', 'Server', t.guilds, 'Server unik')}
      ${stat('sessions', 'Sesi suara', t.sessions, `${t.playing} sedang memutar lagu`)}
      ${stat('lavalink', 'Lavalink', `${lavalink.connected}/${lavalink.nodes.length}`, 'Provider terhubung')}
    </section>
    <section><div class="section-head"><h3>Bot Discord</h3><p>Uptime backend: ${formatUptime(meta?.uptimeSeconds)}</p></div>
      <div class="bot-grid">${bots.map(botCard).join('')}</div></section>
    <section><div class="section-head"><h3>Koneksi Lavalink</h3><p>${mode ?? 'Status provider'}</p></div>
      <div class="two-col">${lavalink.nodes.map(n => providerCard(n, bots)).join('') || 'Menunggu koneksi audio…'}</div></section>
    <p class="foot-note">Diperbarui ${lastUpdate} · Otomatis setiap 15 detik</p>
  </div>`;
}

async function load() {
  if (refresh.disabled) return;
  refresh.disabled = true;
  refresh.classList.add('is-loading');
  let online = false;
  try {
    const res = await fetch('/api/status', { cache: 'no-store', signal: AbortSignal.timeout(12000) });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error();
    lastUpdate = new Date().toLocaleTimeString('id-ID');
    render(data);
    online = true;
  } catch {
    if (!lastUpdate) root.innerHTML = '<div class="banner banner-error">Status belum tersedia. Mencoba lagi otomatis dalam 15 detik.</div>';
  } finally {
    const text = online ? 'API terhubung' : lastUpdate ? 'Data terakhir' : 'API offline';
    $('#api-pill').className = `api-pill is-${online ? 'online' : 'offline'}`;
    $('#api-pill-text').textContent = text;
    $('#sidebar-status p').textContent = online ? `Pembaruan terakhir ${lastUpdate}` : 'Server bot tidak merespons.';
    for (const dot of document.querySelectorAll('#api-pill .dot, #sidebar-status .dot')) dot.className = online ? 'dot dot-ok' : 'dot dot-off';
    refresh.disabled = false;
    refresh.classList.remove('is-loading');
  }
}

refresh.addEventListener('click', load);
root.innerHTML = '<div class="skeleton skeleton-hero"></div>';
load();
setInterval(() => { if (!document.hidden) load(); }, 15000);
