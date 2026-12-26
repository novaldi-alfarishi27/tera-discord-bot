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

export async function callBotApi() {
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

  try {
    const res = await fetch(`${base}/api/status`, {
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
      redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(8000),
    });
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
  } catch {
    return { status: 504, data: { ok: false, error: 'Server bot tidak merespons.' } };
  }
}

export function methodNotAllowed(res, allowed) {
  res.setHeader('Allow', allowed.join(', '));
  return res.status(405).json({ ok: false, error: 'Method tidak didukung.' });
}
