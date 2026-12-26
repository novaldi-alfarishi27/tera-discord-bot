import { callBotApi, methodNotAllowed } from '../lib/botApi.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);

  const result = await callBotApi('/api/status', { method: 'GET' });
  return res.status(result.status).json(
    result.data ?? { ok: false, error: 'Respon kosong dari bot API.' }
  );
}
