export default async function handler(req, res) {
  // CORS allow
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const { url, path, auth } = req.query;

    if (!url) return res.status(400).json({ ok: false, error: 'URL required' });

    const base = url.replace(/\/+$/, '');
    const p = path ? '/' + path : '';
    const qs = new URLSearchParams();
    if (auth) qs.set('auth', auth);
    
    // Firebase API endpoint
    const target = base + p + '.json' + (qs.toString() ? '?' + qs.toString() : '');

    const r = await fetch(target, {
      method: 'GET',
      headers: { 'Accept': 'application/json' }
    });

    const text = await r.text();
    let data;
    try { data = JSON.parse(text); } catch { data = text; }

    if (!r.ok) {
       return res.status(r.status).json({ ok: false, error: 'Firebase error', details: data });
    }

    return res.status(200).json({ ok: true, data });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
