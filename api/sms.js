export default async function handler(req, res) {
  // CORS Headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    // Vercel request parser sometimes sends undefined on root path
    const reqUrl = new URL(req.url, `http://${req.headers.host}`);
    const urlParam = reqUrl.searchParams.get('url');
    const pathParam = reqUrl.searchParams.get('path');
    const authParam = reqUrl.searchParams.get('auth');

    if (!urlParam) {
      return res.status(400).json({ ok: false, error: 'Missing URL parameter' });
    }

    const base = urlParam.replace(/\/+$/, '');
    const p = pathParam ? '/' + pathParam : '';
    const qs = new URLSearchParams();
    if (authParam) qs.set('auth', authParam);
    
    // Firebase REST endpoint
    const target = base + p + '.json' + (qs.toString() ? '?' + qs.toString() : '');

    const r = await fetch(target, {
      method: 'GET',
      headers: { 'Accept': 'application/json' }
    });

    const text = await r.text();
    let data;
    try { data = JSON.parse(text); } catch { data = text; }

    if (!r.ok) {
       return res.status(r.status).json({ ok: false, error: data.error || data || 'Firebase error' });
    }

    return res.status(200).json({ ok: true, data });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.toString() });
  }
}
