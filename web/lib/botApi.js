function getBotApiEnv() {
  const base = (process.env.BOT_API_URL || '').trim().replace(/\/+$/, '');
  const key = (process.env.BOT_API_KEY || '').trim();
  return { base, key };
}

function validateBaseUrl(base) {
  try {
    const url = new URL(base);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return 'BOT_API_URL harus diawali http:// atau https://.';
    }
    return null;
  } catch {
    return 'BOT_API_URL bukan URL yang valid.';
  }
}

export async function callBotApi(path, options = {}) {
  const { base, key } = getBotApiEnv();

  if (!base) {
    return {
      ok: false,
      status: 500,
      data: {
        ok: false,
        error: 'BOT_API_URL belum di-set di Environment Variables Vercel.',
      },
    };
  }
  if (!key) {
    return {
      ok: false,
      status: 500,
      data: {
        ok: false,
        error: 'BOT_API_KEY belum di-set di Environment Variables Vercel.',
      },
    };
  }
  const baseError = validateBaseUrl(base);
  if (baseError) {
    return { ok: false, status: 500, data: { ok: false, error: baseError } };
  }

  const { method = 'GET', body } = options;
  const headers = {
    Authorization: `Bearer ${key}`,
    Accept: 'application/json',
  };
  const fetchOptions = {
    method,
    headers,
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    fetchOptions.body = JSON.stringify(body);
  }

  try {
    const res = await fetch(`${base}${path}`, fetchOptions);
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = {
        ok: false,
        error: `Respon bot API bukan JSON (HTTP ${res.status}). Cek BOT_API_URL dan port Pterodactyl.`,
      };
    }
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    const timeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    const causeCode = err?.cause?.code || err?.cause?.message;
    const detail = causeCode && !String(err.message).includes(causeCode)
      ? `${err.message} (${causeCode})`
      : err.message;
    return {
      ok: false,
      status: 504,
      data: {
        ok: false,
        error: timeout
          ? 'Bot API timeout (10 detik). Pastikan server bot hidup dan port allocation terbuka.'
          : `Tidak bisa terhubung ke bot API: ${detail}`,
        hint:
          'Cek BOT_API_URL, DASHBOARD_API_KEY di bot, DASHBOARD_PORT di Pterodactyl, dan pastikan protocol http/https sesuai.',
      },
    };
  }
}

export function methodNotAllowed(res, allowed) {
  res.setHeader('Allow', allowed.join(', '));
  return res.status(405).json({ ok: false, error: 'Method tidak didukung.' });
}
