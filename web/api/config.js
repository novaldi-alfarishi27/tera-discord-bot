import { callBotApi, methodNotAllowed } from '../lib/botApi.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    const result = await callBotApi('/api/config', { method: 'GET' });
    return res.status(result.status).json(
      result.data ?? { ok: false, error: 'Respon kosong dari bot API.' }
    );
  }

  if (req.method === 'PUT' || req.method === 'POST') {
    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        return res.status(400).json({ ok: false, errors: ['Body request bukan JSON valid.'] });
      }
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json({ ok: false, errors: ['Payload konfigurasi tidak valid.'] });
    }
    const result = await callBotApi('/api/config', { method: 'PUT', body });
    return res.status(result.status).json(
      result.data ?? { ok: false, error: 'Respon kosong dari bot API.' }
    );
  }

  if (req.method === 'DELETE') {
    const result = await callBotApi('/api/config', { method: 'DELETE' });
    return res.status(result.status).json(
      result.data ?? { ok: false, error: 'Respon kosong dari bot API.' }
    );
  }

  return methodNotAllowed(res, ['GET', 'PUT', 'POST', 'DELETE']);
}
