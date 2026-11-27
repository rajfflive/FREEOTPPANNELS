// api/telegram.js
// Server-side Telegram relay. Token NEVER leaves the server.

export default async function handler(req, res) {
  // CORS — lock to your own domain in production
  res.setHeader('Access-Control-Allow-Origin', process.env.ALLOWED_ORIGIN || '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  const BOT_TOKEN = process.env.BOT_TOKEN;
  const CHANNEL_ID = process.env.CHANNEL_ID;
  const OWNER_ID = process.env.OWNER_ID;

  if (!BOT_TOKEN) return res.status(500).json({ ok: false, error: 'Server misconfigured' });

  try {
    const { text, parse_mode = 'HTML', targets = ['channel', 'owner'] } = req.body || {};
    if (!text || typeof text !== 'string') {
      return res.status(400).json({ ok: false, error: 'Missing text' });
    }
    if (text.length > 4000) {
      return res.status(400).json({ ok: false, error: 'Text too long' });
    }

    const chatIds = [];
    if (targets.includes('channel') && CHANNEL_ID) chatIds.push(CHANNEL_ID);
    if (targets.includes('owner') && OWNER_ID) chatIds.push(OWNER_ID);

    const results = await Promise.all(
      chatIds.map(async (chat_id) => {
        try {
          const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id, text, parse_mode })
          });
          const data = await r.json();
          return { chat_id, ok: data.ok, error: data.description || null };
        } catch (e) {
          return { chat_id, ok: false, error: e.message };
        }
      })
    );

    const allOk = results.every(r => r.ok);
    return res.status(allOk ? 200 : 207).json({ ok: allOk, results });
  } catch (err) {
    return res.status(500).json({ ok: false, error: 'Internal error' });
  }
}
