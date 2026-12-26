const INVITE_PERMISSIONS = '3230720';

const DEFAULT_BUTTONS = {
  previous: '⏮',
  pause: '⏸',
  resume: '▶',
  skip: '⏭',
  loop: '🔁',
  shuffle: '🔀',
  queue: 'Queue',
  lyrics: 'Lyrics',
  filters: 'Filters',
  volume: '🔊',
  like: 'Like',
  autoplay: 'Autoplay',
  stop: 'Stop',
  close: 'Close',
};

const BUTTON_KEYS = [
  ['previous', 'Previous'],
  ['pause', 'Pause'],
  ['resume', 'Resume'],
  ['skip', 'Skip'],
  ['loop', 'Loop'],
  ['shuffle', 'Shuffle'],
  ['queue', 'Queue'],
  ['lyrics', 'Lyrics'],
  ['filters', 'Filters'],
  ['volume', 'Volume'],
  ['like', 'Like'],
  ['autoplay', 'Autoplay'],
  ['stop', 'Stop'],
  ['close', 'Close'],
];

const COLOR_SWATCHES = ['e4addb', '7c5cff', '60a5fa', '34d399', 'fbbf24', 'fb7185'];

const ICONS = {
  bots: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 8V4M9 13h.01M15 13h.01M9 19v2M15 19v2M2 13v2M22 13v2"/></svg>`,
  servers: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="6" rx="2"/><rect x="3" y="14" width="18" height="6" rx="2"/><path d="M7 7h.01M7 17h.01"/></svg>`,
  sessions: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>`,
  lavalink: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h3l2-7 4 14 2-7h5"/></svg>`,
  refresh: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>`,
  plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`,
  copy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`,
  alert: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 9v4M12 17h.01M10.3 3.9 2.4 17.1A2 2 0 0 0 4.1 20h15.8a2 2 0 0 0 1.7-2.9L13.7 3.9a2 2 0 0 0-3.4 0Z"/></svg>`,
  info: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>`,
  settings: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10M4 12h4M12 12h8"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/><circle cx="10" cy="12" r="2"/></svg>`,
  trend: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17 9 11l4 4 7-8"/><path d="M14 7h6v6"/></svg>`,
  headphones: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="2" y="14" width="5" height="7" rx="2"/><rect x="17" y="14" width="5" height="7" rx="2"/></svg>`,
};

const state = {
  view: currentView(),
  status: null,
  statusError: null,
  statusLoading: true,
  statusRequest: 0,
  config: null,
  draft: null,
  configError: null,
  configLoading: false,
  configRequest: 0,
  saving: false,
  resetting: false,
  formErrors: [],
  refreshing: false,
};

function currentView() {
  return window.location.hash.startsWith('#/settings') ? 'settings' : 'overview';
}

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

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

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function setByPath(target, path, value) {
  const parts = path.split('.');
  let current = target;
  for (let i = 0; i < parts.length - 1; i += 1) {
    if (!current[parts[i]] || typeof current[parts[i]] !== 'object') current[parts[i]] = {};
    current = current[parts[i]];
  }
  current[parts.at(-1)] = value;
}

function formatUptime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '—';
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}h ${hours}j`;
  if (hours > 0) return `${hours}j ${minutes}m`;
  return `${Math.max(1, minutes)}m`;
}

function inviteUrl(clientId) {
  if (!clientId) return null;
  const params = new URLSearchParams({
    client_id: clientId,
    permissions: INVITE_PERMISSIONS,
    scope: 'bot',
  });
  return `https://discord.com/oauth2/authorize?${params.toString()}`;
}

function hexToRgb(hex) {
  const value = Number.parseInt(hex, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255].join(', ');
}

function applyAccent(hex) {
  if (!/^[0-9a-fA-F]{6}$/.test(String(hex ?? ''))) return;
  document.documentElement.style.setProperty('--accent', `#${hex.toLowerCase()}`);
  document.documentElement.style.setProperty('--accent-rgb', hexToRgb(hex));
}

async function apiFetch(path, options = {}) {
  const res = await fetch(path, {
    cache: 'no-store',
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok || !data?.ok) {
    const message = data?.errors?.length
      ? data.errors.join(' ')
      : data?.error || `Permintaan gagal (HTTP ${res.status}).`;
    const error = new Error(message);
    error.status = res.status;
    error.hint = data?.hint || null;
    throw error;
  }
  return data;
}

/* ---------- Toasts ---------- */
function toast(message, type = 'info') {
  const root = $('#toast-root');
  if (!root) return;
  const icon = type === 'success' ? ICONS.check : type === 'error' ? ICONS.alert : ICONS.info;
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.innerHTML = `<span class="toast-icon">${icon}</span><span>${esc(message)}</span>`;
  root.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 240);
  }, 4600);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/* ---------- Chrome / sidebar ---------- */
function updateChrome() {
  state.view = currentView();
  const isSettings = state.view === 'settings';

  $$('.nav-link').forEach((link) => {
    link.classList.toggle('active', link.dataset.nav === state.view);
  });

  $('#page-eyebrow').textContent = isSettings ? 'KONFIGURASI' : 'OVERVIEW';
  $('#page-title').textContent = isSettings ? 'Pengaturan Bot' : 'Dashboard Bot';
  document.title = `${state.status?.botName || 'Tera'} · ${isSettings ? 'Konfigurasi' : 'Dashboard'}`;

  const pill = $('#api-pill');
  const pillText = $('#api-pill-text');
  const sidebar = $('#sidebar-status');
  const refreshBtn = $('#refresh-btn');
  if (state.refreshing) refreshBtn?.classList.add('is-loading');
  else refreshBtn?.classList.remove('is-loading');

  pill.classList.remove('is-online', 'is-offline');
  let dotClass = 'dot-muted';
  let text = 'Menghubungkan...';

  if (state.statusError && !state.statusLoading) {
    pill.classList.add('is-offline');
    dotClass = 'dot-off';
    text = 'Bot API offline';
  } else if (state.status) {
    pill.classList.add('is-online');
    dotClass = 'dot-ok';
    text = 'Bot API terhubung';
  }

  pill.querySelector('.dot').className = `dot ${dotClass}`;
  pillText.textContent = text;

  if (state.statusError && !state.statusLoading) {
    sidebar.classList.remove('is-online');
    const lastKnown = state.status
      ? `Data terakhir: ${state.status.totals?.ready ?? 0}/${state.status.totals?.bots ?? 0} bot siap · ${state.status.totals?.sessions ?? 0} sesi.`
      : '';
    sidebar.innerHTML = `
      <div class="sidebar-card-head"><span class="dot dot-off"></span><span>Bot API Offline</span></div>
      <p>${esc(lastKnown ? `${lastKnown} Cek koneksi bot di Pterodactyl/Vercel.` : 'Cek Environment Variables Vercel dan pastikan API bot di Pterodactyl berjalan.')}</p>
    `;
  } else if (state.status) {
    const ready = state.status.totals?.ready ?? 0;
    const total = state.status.totals?.bots ?? state.status.bots?.length ?? 0;
    sidebar.classList.add('is-online');
    sidebar.innerHTML = `
      <div class="sidebar-card-head"><span class="dot dot-ok"></span><span>Bot API Online</span></div>
      <p>${ready}/${total} bot siap · ${state.status.totals?.sessions ?? 0} sesi musik aktif.</p>
    `;
  } else {
    sidebar.classList.remove('is-online');
    sidebar.innerHTML = `
      <div class="sidebar-card-head"><span class="dot dot-muted"></span><span>Bot API</span></div>
      <p>Menghubungkan ke server bot...</p>
    `;
  }
}

/* ---------- Overview ---------- */
function renderSkeletonOverview() {
  return `
    <div class="view-stack">
      <div class="skeleton skeleton-hero"></div>
      <div class="skeleton-grid">
        ${Array.from({ length: 4 }, () => '<div class="skeleton skeleton-card"></div>').join('')}
      </div>
      <div class="skeleton-bots">
        ${Array.from({ length: 3 }, () => '<div class="skeleton skeleton-bot"></div>').join('')}
      </div>
    </div>
  `;
}

function renderStatusError() {
  const hint = state.statusError?.hint ? `<p>${esc(state.statusError.hint)}</p>` : '';
  return `
    <div class="view-stack">
      <div class="banner banner-error">
        <span class="banner-icon">${ICONS.alert}</span>
        <div>
          <strong>Tidak bisa terhubung ke bot API</strong>
          <p>${esc(state.statusError?.message || 'Kesalahan tidak diketahui.')}</p>
          ${hint}
        </div>
      </div>
      <div class="card info-card">
        <h3>${ICONS.settings} Checklist koneksi</h3>
        <p>Dashboard di Vercel membaca data dari API kecil yang berjalan di dalam proses bot (Pterodactyl). Pastikan semuanya sudah diatur:</p>
        <div class="kv-list">
          <div class="kv-row"><span>1. Di Pterodactyl (.env bot)</span><strong><code>DASHBOARD_API_KEY</code> + <code>DASHBOARD_PORT</code></strong></div>
          <div class="kv-row"><span>2. Allocation port dibuka</span><strong>Port sama dengan <code>DASHBOARD_PORT</code></strong></div>
          <div class="kv-row"><span>3. Di Vercel (Environment Variables)</span><strong><code>BOT_API_URL</code> + <code>BOT_API_KEY</code></strong></div>
          <div class="kv-row"><span>4. Format URL</span><strong><code>http://IP:PORT</code> atau <code>https://domain</code></strong></div>
        </div>
        <button class="btn btn-primary" type="button" data-action="retry-status">${ICONS.refresh} Coba Lagi</button>
      </div>
    </div>
  `;
}

function renderBotCard(bot) {
  const url = inviteUrl(bot.id);
  const ready = Boolean(bot.ready);
  const initial = esc((bot.username || bot.tag || 'B').slice(0, 1).toUpperCase());
  const avatar = safeHttpUrl(bot.avatar);

  return `
    <article class="bot-card card ${ready ? 'online' : 'offline'}">
      <div class="bot-head">
        <div class="bot-avatar-wrap">
          ${
            avatar
              ? `<img class="bot-avatar" src="${esc(avatar)}" alt="Avatar ${esc(bot.tag)}" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'">`
              : ''
          }
          <div class="bot-avatar-fallback" ${avatar ? 'style="display:none"' : ''}>${initial}</div>
          <span class="status-dot"></span>
        </div>
        <div class="bot-title">
          <h4>${esc(bot.tag)}</h4>
          <p>${bot.id ? `ID ${esc(bot.id)}` : 'Menunggu login...'}</p>
        </div>
        <span class="badge ${ready ? 'badge-ok' : 'badge-off'}">${ready ? 'Online' : 'Offline'}</span>
      </div>

      <div class="bot-metrics">
        <div><span>Server</span><strong>${bot.guilds ?? 0}</strong></div>
        <div><span>Sesi</span><strong>${bot.players ?? 0}</strong></div>
        <div><span>Ping</span><strong>${bot.ping != null ? `${bot.ping} ms` : '—'}</strong></div>
      </div>

      ${
        bot.nowPlaying?.length
          ? `<div class="bot-now"><span>Sedang diputar</span><p>${esc(bot.nowPlaying[0])}</p></div>`
          : ''
      }

      <div class="bot-actions">
        ${
          url
            ? `<a class="btn btn-primary btn-sm" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${ICONS.plus} Invite ke Server</a>
               <button class="btn btn-ghost btn-sm" type="button" data-action="copy-invite" data-url="${esc(url)}">${ICONS.copy} Salin</button>`
            : `<button class="btn btn-ghost btn-sm" type="button" disabled>Invite belum tersedia</button>`
        }
      </div>
      ${
        !ready
          ? `<p class="bot-note">Bot belum online. Cek token dan aktifkan Message Content Intent di Developer Portal.</p>`
          : ''
      }
    </article>
  `;
}

function renderOverview() {
  const root = $('#view-root');
  if (!root) return;

  if (!state.status && state.statusLoading) {
    root.innerHTML = renderSkeletonOverview();
    return;
  }
  if (!state.status) {
    root.innerHTML = renderStatusError();
    return;
  }

  const status = state.status;
  const ready = status.totals?.ready ?? 0;
  const total = status.totals?.bots ?? status.bots?.length ?? 0;
  const sessions = status.totals?.sessions ?? 0;
  const guilds = status.totals?.guilds ?? 0;
  const lavalinkTotal = status.lavalink?.nodes?.length ?? 0;
  const lavalinkConnected = status.lavalink?.connected ?? 0;

  const heroTitle =
    total > 0 && ready === total
      ? 'Semua bot siap melayani voice channel.'
      : ready === 0
        ? 'Menunggu bot login ke Discord...'
        : `${ready} dari ${total} bot sudah online.`;

  const heroDesc =
    ready === 0
      ? 'Pastikan token di .env benar dan bot sudah diundang ke server. Dashboard akan otomatis memperbarui status.'
      : 'Undang ketiga bot ke server yang sama. Setiap voice channel akan otomatis dilayani bot yang masih free, jadi satu server bisa memutar musik di beberapa voice channel sekaligus.';

  const staleWarning =
    state.statusError && !state.statusLoading
      ? `<div class="banner banner-warn">
           <span class="banner-icon">${ICONS.alert}</span>
           <div><strong>Gagal memperbarui status</strong><p>${esc(state.statusError.message)} Menampilkan data terakhir.</p></div>
         </div>`
      : '';

  const nodesMarkup = (status.lavalink?.nodes || []).length
    ? status.lavalink.nodes
        .map(
          (node) => `
            <div class="kv-row">
              <span>${esc(node.name)}</span>
              <strong><span class="dot ${node.connected ? 'dot-ok' : 'dot-off'}"></span>${node.connected ? 'Terhubung' : 'Terputus'}</strong>
            </div>
          `
        )
        .join('')
    : `<div class="kv-row"><span>Node</span><strong><span class="dot dot-warn"></span>Menunggu koneksi</strong></div>`;

  const prefix = status.prefix || '+';

  root.innerHTML = `
    <div class="view-stack">
      ${staleWarning}
      <section class="hero card">
        <div class="hero-copy">
          <span class="chip chip-live"><span class="pulse"></span>${ready}/${total} bot online</span>
          <h2>${esc(heroTitle)}</h2>
          <p>${esc(heroDesc)}</p>
          <div class="hero-actions">
            <a class="btn btn-primary" href="#/settings">${ICONS.settings} Buka Konfigurasi</a>
            <button class="btn btn-ghost" type="button" data-action="scroll-invite">${ICONS.plus} Undang Bot</button>
          </div>
        </div>
        <div class="hero-art" aria-hidden="true">
          <div class="hero-art-ring"></div>
          <div class="hero-art-core">T</div>
        </div>
      </section>

      <section class="stats-grid" aria-label="Ringkasan">
        <article class="stat-card card">
          <div class="stat-top"><span class="stat-label">Bot Online</span><span class="stat-icon">${ICONS.bots}</span></div>
          <div class="stat-value">${ready}<small>/${total}</small></div>
          <div class="stat-sub">${ready === total && total > 0 ? 'Semua bot siap melayani' : 'Sebagian bot belum siap'}</div>
        </article>
        <article class="stat-card card">
          <div class="stat-top"><span class="stat-label">Server</span><span class="stat-icon">${ICONS.servers}</span></div>
          <div class="stat-value">${guilds}</div>
          <div class="stat-sub">Server unik yang dijangkau bot</div>
        </article>
        <article class="stat-card card">
          <div class="stat-top"><span class="stat-label">Sesi Musik</span><span class="stat-icon">${ICONS.sessions}</span></div>
          <div class="stat-value">${sessions}</div>
          <div class="stat-sub">${status.totals?.playing ?? 0} sedang memutar lagu</div>
        </article>
        <article class="stat-card card">
          <div class="stat-top"><span class="stat-label">Lavalink</span><span class="stat-icon">${ICONS.lavalink}</span></div>
          <div class="stat-value">${lavalinkTotal ? `${lavalinkConnected}<small>/${lavalinkTotal}</small>` : '—'}</div>
          <div class="stat-sub">${lavalinkTotal ? (lavalinkConnected > 0 ? 'Node audio terhubung' : 'Node audio terputus') : 'Menunggu node audio'}</div>
        </article>
      </section>

      <section id="invite-section">
        <div class="section-head">
          <div>
            <h3>Undang Bot ke Server</h3>
            <p>Klik Invite pada masing-masing bot, lalu pilih server Discord yang sama untuk ketiganya.</p>
          </div>
        </div>
        <div class="bot-grid">
          ${(status.bots || []).map(renderBotCard).join('') || '<div class="card info-card">Belum ada token bot yang terdaftar di .env.</div>'}
        </div>
      </section>

      <section class="two-col">
        <article class="info-card card">
          <h3>${ICONS.headphones} Cara kerja multi-bot</h3>
          <p>Satu bot hanya bisa berada di satu voice channel per server. Dengan 3 bot, kamu bisa memutar musik di 3 voice channel berbeda secara bersamaan.</p>
          <div class="flow-list">
            <div class="flow-item"><span class="voice-tag">Voice 1</span><span class="flow-arrow">→</span><span>User ketik <code>${esc(prefix)}play</code>, dilayani bot pertama yang free.</span></div>
            <div class="flow-item"><span class="voice-tag">Voice 2</span><span class="flow-arrow">→</span><span>User lain ketik <code>${esc(prefix)}play</code>, otomatis dialihkan ke bot kedua.</span></div>
            <div class="flow-item"><span class="voice-tag">Voice 3</span><span class="flow-arrow">→</span><span>Dilayani bot ketiga. Command <code>${esc(prefix)}skip</code> di channel itu ke bot yang sama.</span></div>
          </div>
        </article>

        <article class="info-card card">
          <h3>${ICONS.trend} Status backend</h3>
          <div class="kv-list">
            ${nodesMarkup}
            <div class="kv-row"><span>Uptime backend</span><strong>${formatUptime(status.meta?.uptimeSeconds)}</strong></div>
            <div class="kv-row"><span>Prefix aktif</span><strong><code>${esc(prefix)}</code></strong></div>
            <div class="kv-row"><span>Command terdaftar</span><strong>${status.commandCount ?? '—'}</strong></div>
          </div>
          <div class="command-chips">
            <span class="command-chip">${esc(prefix)}help</span>
            <span class="command-chip">${esc(prefix)}play &lt;judul&gt;</span>
            <span class="command-chip">${esc(prefix)}skip</span>
            <span class="command-chip">${esc(prefix)}queue</span>
            <span class="command-chip">${esc(prefix)}stop</span>
            <span class="command-chip">${esc(prefix)}autoplay</span>
          </div>
        </article>
      </section>

      <p class="foot-note">Status diperbarui otomatis setiap 15 detik.</p>
    </div>
  `;
}

/* ---------- Settings ---------- */
function validateDraft(draft) {
  const errors = [];
  const prefix = String(draft.prefix ?? '').trim();
  if (!prefix || prefix.length > 5 || /\s/.test(prefix)) {
    errors.push('Prefix harus 1-5 karakter tanpa spasi.');
  }

  const name = String(draft.name ?? '').trim();
  if (!name) errors.push('Nama bot tidak boleh kosong.');
  else if (name.length > 100) errors.push('Nama bot maksimal 100 karakter.');

  const description = String(draft.description ?? '').trim();
  if (!description) errors.push('Deskripsi bot tidak boleh kosong.');
  else if (description.length > 500) errors.push('Deskripsi bot maksimal 500 karakter.');

  const activity = String(draft.activity ?? '').trim();
  if (!activity) errors.push('Activity bot tidak boleh kosong.');
  else if (activity.length > 128) errors.push('Activity bot maksimal 128 karakter.');

  for (const [key, label] of [
    ['header', 'URL header/banner'],
    ['avatar', 'URL avatar'],
  ]) {
    const value = String(draft[key] ?? '').trim();
    if (value && !safeHttpUrl(value)) {
      errors.push(`${label} harus URL http:// atau https:// yang valid, atau kosongkan.`);
    }
  }

  if (!/^[0-9a-f]{6}$/.test(String(draft.accentColor ?? ''))) {
    errors.push('Warna aksen harus hex 6 digit, contoh e4addb.');
  }

  for (const [key, label] of [
    ['website', 'Website'],
    ['support', 'Support'],
  ]) {
    const link = draft[key] || {};
    const linkLabel = String(link.label ?? '').trim();
    if (!linkLabel) errors.push(`Label tombol ${label} tidak boleh kosong.`);
    else if (linkLabel.length > 80) errors.push(`Label tombol ${label} maksimal 80 karakter.`);
    const url = String(link.url ?? '').trim();
    if (url && !safeHttpUrl(url)) {
      errors.push(`URL ${label} harus http:// atau https:// yang valid, atau kosongkan.`);
    }
  }

  for (const [key] of BUTTON_KEYS) {
    const value = String(draft.buttons?.[key] ?? '').trim();
    if (!value) errors.push(`Label tombol ${key} tidak boleh kosong.`);
    else if (value.length > 80) errors.push(`Label tombol ${key} maksimal 80 karakter.`);
  }

  if (typeof draft.autoplay !== 'boolean') errors.push('Autoplay harus true atau false.');
  if (!Number.isInteger(draft.defaultVolume) || draft.defaultVolume < 0 || draft.defaultVolume > 200) {
    errors.push('Volume default harus bilangan bulat 0-200.');
  }
  if (!Number.isInteger(draft.playerUpdateMs) || draft.playerUpdateMs < 2000 || draft.playerUpdateMs > 60000) {
    errors.push('Interval update panel harus bilangan bulat 2000-60000 ms.');
  }

  return errors;
}

function preparePayload(draft) {
  return {
    prefix: String(draft.prefix ?? '').trim(),
    name: String(draft.name ?? '').trim(),
    description: String(draft.description ?? '').trim(),
    activity: String(draft.activity ?? '').trim(),
    header: String(draft.header ?? '').trim(),
    avatar: String(draft.avatar ?? '').trim(),
    accentColor: String(draft.accentColor ?? '').trim().replace(/^#/, '').toLowerCase(),
    website: {
      label: String(draft.website?.label ?? '').trim(),
      url: String(draft.website?.url ?? '').trim(),
    },
    support: {
      label: String(draft.support?.label ?? '').trim(),
      url: String(draft.support?.url ?? '').trim(),
    },
    buttons: Object.fromEntries(
      BUTTON_KEYS.map(([key]) => [key, String(draft.buttons?.[key] ?? '').trim()])
    ),
    autoplay: Boolean(draft.autoplay),
    defaultVolume: draft.defaultVolume,
    playerUpdateMs: draft.playerUpdateMs,
  };
}

function isDirty() {
  if (!state.config || !state.draft) return false;
  return JSON.stringify(state.draft) !== JSON.stringify(state.config);
}

function previewMarkup(draft) {
  if (!draft) return '';
  const accentHex = /^[0-9a-f]{6}$/i.test(String(draft.accentColor ?? ''))
    ? String(draft.accentColor).toLowerCase()
    : 'e4addb';
  const accent = `#${accentHex}`;
  const name = String(draft.name ?? '').trim() || 'Music';
  const description =
    String(draft.description ?? '').trim() || 'Putar musik bersama teman di voice channel.';
  const prefix = String(draft.prefix ?? '').trim() || '+';
  const header = safeHttpUrl(draft.header);
  const avatar = safeHttpUrl(draft.avatar);
  const initial = esc(name.slice(0, 1).toUpperCase());

  const linkButtons = [];
  for (const [key, fallback] of [
    ['website', 'Website'],
    ['support', 'Support'],
  ]) {
    const link = draft[key] || {};
    const url = safeHttpUrl(link.url);
    if (!url) continue;
    const label = String(link.label ?? '').trim() || fallback;
    linkButtons.push(`<span class="discord-link-btn">${esc(label)}</span>`);
  }

  const label = (key) => {
    const value = String(draft.buttons?.[key] ?? '').trim();
    return esc(value || DEFAULT_BUTTONS[key] || key);
  };

  const progressVolume = Number.isFinite(Number(draft.defaultVolume))
    ? Math.max(0, Math.min(200, Number(draft.defaultVolume)))
    : 100;

  return `
    <div class="discord-preview" style="--accent:${accent}">
      ${
        header
          ? `<div class="discord-banner"><img src="${esc(header)}" alt="Preview header" onerror="this.parentElement.innerHTML='<div class=&quot;discord-banner-placeholder&quot;>Gambar header gagal dimuat</div>'"></div>`
          : `<div class="discord-banner"><div class="discord-banner-placeholder">Belum ada header/banner</div></div>`
      }

      <div class="discord-embed" style="border-left-color:${accent}">
        <div class="discord-help-top">
          <div>
            <h4>${esc(name)}</h4>
            <p>${esc(description)}</p>
          </div>
          ${
            avatar
              ? `<img class="discord-avatar" src="${esc(avatar)}" alt="Preview avatar" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'">`
              : ''
          }
          <div class="discord-avatar discord-avatar-fallback" ${avatar ? 'style="display:none"' : ''}>${initial}</div>
        </div>
        <div class="discord-divider"></div>
        <div class="discord-stats">
          <span><strong>Prefix</strong> <code>${esc(prefix)}</code></span>
          <span><strong>Commands</strong> <code>${state.status?.commandCount ?? 15}</code> · <strong>Modules</strong> <code>2</code></span>
        </div>
        <div class="discord-select">Select a category...</div>
        ${linkButtons.length ? `<div class="discord-links">${linkButtons.join('')}</div>` : ''}
      </div>

      <div class="discord-player" style="border-left-color:${accent}">
        <div class="discord-player-top">
          <div>
            <strong>Now playing</strong>
            <small>Contoh Judul Lagu — Artis</small>
          </div>
          <div class="discord-thumb">
            ${
              avatar
                ? `<img src="${esc(avatar)}" alt="Thumbnail" onerror="this.parentElement.textContent='♪'">`
                : '♪'
            }
          </div>
        </div>
        <div class="discord-progress">
          <div class="discord-bar"><span style="background:${accent}"></span></div>
          <small>1:24 / 3:20 · Playing · Vol ${progressVolume}</small>
        </div>
        <div class="discord-btn-rows">
          <div class="discord-btn-row">
            <span class="discord-btn">${label('previous')}</span>
            <span class="discord-btn is-primary">${label('pause')}</span>
            <span class="discord-btn">${label('skip')}</span>
            <span class="discord-btn">${label('loop')}</span>
            <span class="discord-btn">${label('shuffle')}</span>
          </div>
          <div class="discord-btn-row">
            <span class="discord-btn">${label('queue')}</span>
            <span class="discord-btn">${label('lyrics')}</span>
            <span class="discord-btn">${label('filters')}</span>
            <span class="discord-btn">${label('volume')}</span>
            <span class="discord-btn">${label('like')}</span>
          </div>
          <div class="discord-btn-row">
            <span class="discord-btn ${draft.autoplay ? 'is-primary' : ''}">${label('autoplay')}</span>
            <span class="discord-btn is-danger">${label('stop')}</span>
            <span class="discord-btn">${label('close')}</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

function fieldInput({ label, field, value, placeholder = '', hint = '', maxlength, type = 'text', full = false }) {
  return `
    <div class="field ${full ? 'full' : ''}">
      <label for="field-${field.replaceAll('.', '-')}">${esc(label)}</label>
      <input class="input" id="field-${field.replaceAll('.', '-')}" type="${type}" data-field="${esc(field)}"
        value="${esc(value ?? '')}" placeholder="${esc(placeholder)}" ${maxlength ? `maxlength="${maxlength}"` : ''} autocomplete="off" spellcheck="false" />
      ${hint ? `<span class="hint">${hint}</span>` : ''}
    </div>
  `;
}

function settingsSkeleton() {
  return `
    <div class="settings-grid">
      <div class="settings-col">
        <div class="skeleton" style="height:62px;margin-bottom:16px"></div>
        <div class="skeleton" style="height:210px;margin-bottom:16px"></div>
        <div class="skeleton" style="height:190px;margin-bottom:16px"></div>
        <div class="skeleton" style="height:260px"></div>
      </div>
      <div class="preview-col"><div class="skeleton" style="height:430px"></div></div>
    </div>
  `;
}

function renderSettings() {
  const root = $('#view-root');
  if (!root) return;

  if (state.configLoading && !state.config) {
    root.innerHTML = settingsSkeleton();
    return;
  }

  if (!state.config) {
    const message = state.configError || 'Konfigurasi belum bisa dimuat.';
    root.innerHTML = `
      <div class="banner banner-error">
        <span class="banner-icon">${ICONS.alert}</span>
        <div><strong>Gagal memuat konfigurasi</strong><p>${esc(message)}</p></div>
      </div>
      <button class="btn btn-primary" type="button" data-action="retry-config">${ICONS.refresh} Coba Lagi</button>
    `;
    return;
  }

  const d = state.draft;
  const headerPreview = safeHttpUrl(d.header);
  const avatarPreview = safeHttpUrl(d.avatar);
  const errorsMarkup = state.formErrors.length
    ? `<div class="banner banner-error" role="alert">
         <span class="banner-icon">${ICONS.alert}</span>
         <div><strong>Periksa kembali konfigurasi</strong><ul>${state.formErrors.map((err) => `<li>${esc(err)}</li>`).join('')}</ul></div>
       </div>`
    : '';

  const refreshError =
    state.configError
      ? `<div class="banner banner-warn"><span class="banner-icon">${ICONS.alert}</span><div><strong>Gagal memuat ulang konfigurasi</strong><p>${esc(state.configError)}</p></div></div>`
      : '';

  root.innerHTML = `
    <div class="settings-grid">
      <div class="settings-col">
        <div class="settings-toolbar card">
          <div class="dirty-wrap">
            <span class="dot"></span>
            <span id="dirty-status">Tersimpan</span>
          </div>
          <div class="toolbar-actions">
            <button class="btn btn-ghost" type="button" data-action="reset-form">Batalkan</button>
            <button class="btn btn-primary" type="button" data-action="save-config">Simpan Perubahan</button>
          </div>
        </div>

        ${refreshError}
        <div id="settings-errors">${errorsMarkup}</div>

        <form id="settings-form" autocomplete="off" novalidate>
          <section class="form-card card">
            <div class="form-card-head">
              <span class="form-step">1</span>
              <div>
                <h3>Identitas Bot</h3>
                <p>Nama, deskripsi, dan activity yang tampil di menu bantuan serta presence Discord.</p>
              </div>
            </div>
            <div class="field-grid">
              ${fieldInput({ label: 'Prefix command', field: 'prefix', value: d.prefix, placeholder: '+', maxlength: 5, hint: '1-5 karakter tanpa spasi. Berlaku langsung untuk pesan berikutnya.' })}
              ${fieldInput({ label: 'Nama bot', field: 'name', value: d.name, placeholder: 'Tera Music', maxlength: 100 })}
              <div class="field full">
                <label for="field-description">Deskripsi bot</label>
                <textarea class="textarea" id="field-description" data-field="description" maxlength="500" placeholder="Putar musik bersama teman di voice channel.">${esc(d.description)}</textarea>
                <span class="hint">Maksimal 500 karakter. Tampil di bawah nama bot pada menu <code>+help</code>.</span>
              </div>
              ${fieldInput({ label: 'Activity Discord', field: 'activity', value: d.activity, placeholder: '+help | Music', maxlength: 128, hint: 'Teks status "Listening to ..." pada bot.' })}
            </div>
          </section>

          <section class="form-card card">
            <div class="form-card-head">
              <span class="form-step">2</span>
              <div>
                <h3>Branding &amp; Tampilan</h3>
                <p>Atur warna aksen Components V2, banner header, dan avatar untuk menu bantuan.</p>
              </div>
            </div>
            <div class="field-grid">
              <div class="field full">
                <span class="field-label">Warna aksen</span>
                <div class="color-field">
                  <input class="color-picker" type="color" data-field="accentColor" value="#${esc(/^[0-9a-f]{6}$/i.test(d.accentColor || '') ? d.accentColor : 'e4addb')}" aria-label="Pilih warna aksen" />
                  <div class="hex-wrap">
                    <span>#</span>
                    <input type="text" data-field="accentColor" value="${esc(d.accentColor ?? '')}" maxlength="7" spellcheck="false" aria-label="Kode hex warna aksen" />
                  </div>
                  <div class="swatches">
                    ${COLOR_SWATCHES.map((hex) => `<button class="swatch" type="button" data-action="pick-color" data-color="${hex}" style="background:#${hex}" title="#${hex}" aria-label="Pakai warna #${hex}"></button>`).join('')}
                  </div>
                </div>
                <span class="hint">Warna border &amp; aksen container Discord (hex 6 digit).</span>
              </div>
              ${fieldInput({ label: 'URL header / banner', field: 'header', value: d.header, placeholder: 'https://.../banner.png', hint: `${headerPreview ? '<span style="color:#86efac">URL valid</span>' : 'Kosong = tanpa banner.'} Harus link gambar langsung http/https.` })}
              ${fieldInput({ label: 'URL avatar', field: 'avatar', value: d.avatar, placeholder: 'https://.../avatar.png', hint: `${avatarPreview ? '<span style="color:#86efac">URL valid</span>' : 'Kosong = pakai avatar Discord bot.'} Harus link gambar langsung http/https.` })}
            </div>
          </section>

          <section class="form-card card">
            <div class="form-card-head">
              <span class="form-step">3</span>
              <div>
                <h3>Tombol Link Bantuan</h3>
                <p>Tombol link muncul di bagian paling bawah menu <code>${esc(d.prefix || '+')}help</code>. Kosongkan URL untuk menyembunyikan tombol.</p>
              </div>
            </div>
            <div class="field-grid">
              ${fieldInput({ label: 'Label tombol Website', field: 'website.label', value: d.website?.label, placeholder: 'Website', maxlength: 80 })}
              ${fieldInput({ label: 'URL Website', field: 'website.url', value: d.website?.url, placeholder: 'https://website-kamu.com', hint: 'Opsional. Harus http:// atau https://.' })}
              ${fieldInput({ label: 'Label tombol Support', field: 'support.label', value: d.support?.label, placeholder: 'Support', maxlength: 80 })}
              ${fieldInput({ label: 'URL Support', field: 'support.url', value: d.support?.url, placeholder: 'https://discord.gg/server-kamu', hint: 'Opsional. Harus http:// atau https://.' })}
            </div>
          </section>

          <section class="form-card card">
            <div class="form-card-head">
              <span class="form-step">4</span>
              <div>
                <h3>Playback &amp; Panel</h3>
                <p>Default untuk sesi baru dan interval pembaruan panel pemutar musik.</p>
              </div>
            </div>
            <div class="field-grid">
              <div class="field full">
                <div class="switch-row">
                  <div class="switch-copy">
                    <strong>Autoplay default</strong>
                    <span>Jika aktif, antrian yang habis otomatis lanjut ke lagu terkait. Berlaku untuk sesi baru.</span>
                  </div>
                  <label class="switch">
                    <input type="checkbox" data-field="autoplay" ${d.autoplay ? 'checked' : ''} aria-label="Autoplay default" />
                    <span class="switch-track"></span>
                  </label>
                </div>
              </div>
              <div class="field">
                <label for="field-defaultVolume">Volume default (0-200)</label>
                <div class="range-row">
                  <input id="field-defaultVolume" type="range" min="0" max="200" step="1" data-field="defaultVolume" value="${Number.isFinite(Number(d.defaultVolume)) ? Math.max(0, Math.min(200, Number(d.defaultVolume))) : 100}" />
                  <output class="range-output" id="volume-output">${esc(d.defaultVolume)}%</output>
                </div>
                <span class="hint">Dipakai saat bot membuat sesi player baru.</span>
              </div>
              ${fieldInput({ label: 'Interval update panel (ms)', field: 'playerUpdateMs', value: d.playerUpdateMs, type: 'number', placeholder: '5000', hint: '2000-60000 ms. Progress bar player diperbarui tiap interval ini.', })}
            </div>
          </section>

          <section class="form-card card">
            <div class="form-card-head">
              <span class="form-step">5</span>
              <div>
                <h3>Label Tombol Player</h3>
                <p>Label untuk 14 tombol interaktif pada panel Now Playing.</p>
              </div>
            </div>
            <div class="button-labels-grid">
              ${BUTTON_KEYS.map(([key, title]) => `
                <div class="btn-label-field">
                  <label for="field-btn-${key}">${esc(title)}</label>
                  <input class="input" id="field-btn-${key}" type="text" data-field="buttons.${key}" value="${esc(d.buttons?.[key] ?? '')}" maxlength="80" placeholder="${esc(DEFAULT_BUTTONS[key])}" autocomplete="off" />
                </div>
              `).join('')}
            </div>
          </section>

          <div class="form-footer">
            <p>Perubahan disimpan ke <code>data/dashboard-config.json</code> di server bot dan langsung diterapkan tanpa restart. Tombol <em>Kembalikan ke .env</em> menghapus file override tersebut.</p>
            <div class="toolbar-actions">
              <button class="btn btn-danger" type="button" data-action="reset-env">Kembalikan ke .env</button>
              <button class="btn btn-primary" type="button" data-action="save-config">Simpan Perubahan</button>
            </div>
          </div>
        </form>
      </div>

      <aside class="preview-col">
        <div class="preview-card card">
          <div class="preview-head">
            <div>
              <h3>Preview Tampilan</h3>
              <p>Perkiraan tampilan di Discord</p>
            </div>
            <span class="badge badge-accent">Components V2</span>
          </div>
          <div id="preview-root">${previewMarkup(d)}</div>
          <p class="preview-hint">Preview hanya perkiraan visual. Tampilan asli mengikuti renderer Discord.</p>
        </div>
      </aside>
    </div>
  `;

  updateSettingsChrome();
}

function updateSettingsChrome() {
  const dirty = isDirty();

  const dirtyWrap = $('.dirty-wrap');
  const dirtyStatus = $('#dirty-status');
  if (dirtyStatus) {
    if (state.saving) dirtyStatus.textContent = 'Menyimpan...';
    else if (state.resetting) dirtyStatus.textContent = 'Mengembalikan ke .env...';
    else if (dirty) dirtyStatus.textContent = 'Ada perubahan belum disimpan';
    else dirtyStatus.textContent = 'Semua perubahan tersimpan';
    if (dirtyWrap) dirtyWrap.classList.toggle('is-dirty', dirty && !state.saving);
  }

  const saveDisabled = !dirty || state.saving || state.resetting;
  $$('[data-action="save-config"]').forEach((btn) => {
    btn.disabled = saveDisabled;
    btn.textContent = state.saving ? 'Menyimpan...' : 'Simpan Perubahan';
  });
  $$('[data-action="reset-form"]').forEach((btn) => {
    btn.disabled = !dirty || state.saving || state.resetting;
  });
  $$('[data-action="reset-env"]').forEach((btn) => {
    btn.disabled = state.saving || state.resetting;
    btn.textContent = state.resetting ? 'Mengembalikan...' : 'Kembalikan ke .env';
  });

  const errorsRoot = $('#settings-errors');
  if (errorsRoot) {
    if (state.formErrors.length) {
      errorsRoot.innerHTML = `
        <div class="banner banner-error" role="alert">
          <span class="banner-icon">${ICONS.alert}</span>
          <div><strong>Periksa kembali konfigurasi</strong><ul>${state.formErrors.map((err) => `<li>${esc(err)}</li>`).join('')}</ul></div>
        </div>
      `;
    } else {
      errorsRoot.innerHTML = '';
    }
  }

  const previewRoot = $('#preview-root');
  if (previewRoot && state.draft) {
    previewRoot.innerHTML = previewMarkup(state.draft);
  }
}

/* ---------- Data loading ---------- */
async function loadStatus({ silent = false } = {}) {
  const requestId = ++state.statusRequest;
  if (!silent) state.refreshing = true;
  if (!state.status) state.statusLoading = true;
  updateChrome();
  if (!silent && state.view === 'overview' && !state.status) renderOverview();

  try {
    const data = await apiFetch('/api/status');
    if (requestId !== state.statusRequest) return;
    state.status = data;
    state.statusError = null;
  } catch (err) {
    if (requestId !== state.statusRequest) return;
    state.statusError = err;
  } finally {
    if (requestId === state.statusRequest) {
      state.statusLoading = false;
      state.refreshing = false;
      updateChrome();
      if (state.view === 'overview') renderOverview();
    }
  }
}

async function loadConfig({ silent = false } = {}) {
  const requestId = ++state.configRequest;
  if (!silent) state.refreshing = true;
  if (!state.config) state.configLoading = true;
  state.configError = null;
  updateChrome();
  if (state.view === 'settings' && !silent) renderSettings();

  try {
    const data = await apiFetch('/api/config');
    if (requestId !== state.configRequest) return;
    state.config = data.config;
    state.draft = clone(data.config);
    state.formErrors = [];
    state.configError = null;
    applyAccent(state.draft.accentColor);
  } catch (err) {
    if (requestId !== state.configRequest) return;
    state.configError = err.message;
  } finally {
    if (requestId === state.configRequest) {
      state.configLoading = false;
      state.refreshing = false;
      updateChrome();
      if (state.config && state.view === 'overview') {
        // Prefix/nama mungkin berubah; status berikutnya akan menyusul.
      }
      if (state.view === 'settings') renderSettings();
    }
  }
}

/* ---------- Actions ---------- */
async function saveConfig() {
  if (!state.draft || state.saving || state.resetting) return;
  const errors = validateDraft(state.draft);
  if (errors.length) {
    state.formErrors = errors;
    updateSettingsChrome();
    toast(errors[0], 'error');
    return;
  }

  state.saving = true;
  state.formErrors = [];
  updateSettingsChrome();

  try {
    const payload = preparePayload(state.draft);
    const data = await apiFetch('/api/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    state.config = data.config;
    state.draft = clone(data.config);
    applyAccent(state.config.accentColor);
    state.saving = false;
    renderSettings();
    toast('Konfigurasi tersimpan dan langsung diterapkan ke bot.', 'success');
    loadStatus({ silent: true });
  } catch (err) {
    state.saving = false;
    state.formErrors = [err.message];
    updateSettingsChrome();
    toast(err.message, 'error');
  }
}

function resetForm() {
  if (!state.config) return;
  state.draft = clone(state.config);
  state.formErrors = [];
  applyAccent(state.config.accentColor);
  renderSettings();
  toast('Perubahan dibatalkan.', 'info');
}

async function resetToEnv() {
  if (!state.config || state.saving || state.resetting) return;
  const confirmed = window.confirm(
    'Kembalikan semua konfigurasi ke nilai .env? Override dari dashboard (data/dashboard-config.json) akan dihapus.'
  );
  if (!confirmed) return;

  state.resetting = true;
  state.formErrors = [];
  updateSettingsChrome();

  try {
    const data = await apiFetch('/api/config', { method: 'DELETE' });
    state.config = data.config;
    state.draft = clone(data.config);
    applyAccent(state.config.accentColor);
    state.resetting = false;
    renderSettings();
    toast('Konfigurasi dikembalikan ke nilai .env.', 'success');
    loadStatus({ silent: true });
  } catch (err) {
    state.resetting = false;
    state.formErrors = [err.message];
    updateSettingsChrome();
    toast(err.message, 'error');
  }
}

async function handleRefresh() {
  if (state.refreshing) return;
  if (state.view === 'overview') {
    await loadStatus();
    return;
  }
  if (isDirty()) {
    const confirmed = window.confirm(
      'Ada perubahan yang belum disimpan. Muat ulang konfigurasi dan buang perubahan?'
    );
    if (!confirmed) return;
  }
  await loadConfig();
}

function handleFormInput(event) {
  const el = event.target.closest('[data-field]');
  if (!el || !state.draft) return;

  const field = el.dataset.field;
  let value;
  if (el.type === 'checkbox') value = el.checked;
  else if (el.type === 'number' || el.type === 'range') value = el.value === '' ? '' : Number(el.value);
  else value = el.value;

  if (field === 'accentColor') {
    const raw =
      el.type === 'color'
        ? String(el.value || '').replace('#', '').toLowerCase()
        : String(el.value || '').trim().replace(/^#/, '').toLowerCase();
    state.draft.accentColor = raw;
    const valid = /^[0-9a-f]{6}$/.test(raw);
    if (valid) {
      applyAccent(raw);
      for (const other of $$('[data-field="accentColor"]')) {
        if (other === el) continue;
        other.value = other.type === 'color' ? `#${raw}` : raw;
      }
    }
  } else {
    setByPath(state.draft, field, value);
    if (field === 'defaultVolume') {
      const out = $('#volume-output');
      if (out) out.textContent = `${value}%`;
    }
  }

  if (state.formErrors.length) state.formErrors = [];
  updateSettingsChrome();
}

function handleClick(event) {
  const actionEl = event.target.closest('[data-action]');
  if (!actionEl) return;
  const action = actionEl.dataset.action;

  if (action === 'copy-invite') {
    event.preventDefault();
    const url = actionEl.dataset.url;
    copyText(url).then((ok) => {
      if (ok) toast('Link invite disalin ke clipboard.', 'success');
      else toast('Gagal menyalin. Salin manual dari tombol Invite.', 'error');
    });
    return;
  }

  if (action === 'retry-status') {
    loadStatus();
    return;
  }

  if (action === 'retry-config') {
    loadConfig();
    return;
  }

  if (action === 'scroll-invite') {
    $('#invite-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  if (action === 'save-config') {
    saveConfig();
    return;
  }

  if (action === 'reset-form') {
    resetForm();
    return;
  }

  if (action === 'reset-env') {
    resetToEnv();
    return;
  }

  if (action === 'pick-color') {
    const color = actionEl.dataset.color;
    if (!state.draft || !/^[0-9a-f]{6}$/.test(color || '')) return;
    state.draft.accentColor = color;
    for (const other of $$('[data-field="accentColor"]')) {
      other.value = other.type === 'color' ? `#${color}` : color;
    }
    applyAccent(color);
    if (state.formErrors.length) state.formErrors = [];
    updateSettingsChrome();
  }
}

function handleHashChange() {
  state.view = currentView();
  updateChrome();
  if (state.view === 'overview') {
    renderOverview();
  } else {
    renderSettings();
    if (!state.config && !state.configLoading) loadConfig();
  }
}

function bindEvents() {
  window.addEventListener('hashchange', handleHashChange);
  document.addEventListener('click', handleClick);
  $('#refresh-btn')?.addEventListener('click', handleRefresh);
  $('#view-root')?.addEventListener('input', handleFormInput);
  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      if (state.view === 'settings' && state.config) {
        event.preventDefault();
        saveConfig();
      }
    }
  });
}

async function init() {
  bindEvents();
  state.view = currentView();
  updateChrome();

  let configTask = null;
  if (state.view === 'overview') {
    renderOverview();
  } else {
    // Mulai load lebih dulu supaya form menampilkan skeleton, bukan pesan gagal sesaat.
    configTask = loadConfig();
    renderSettings();
  }

  await Promise.all([loadStatus(), configTask]);

  setInterval(() => {
    if (document.visibilityState === 'visible') loadStatus({ silent: true });
  }, 15000);
}

init();
