export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const { url, path, method = 'GET', auth } = req.query;

    if (!url || !/^https?:\/\//.test(url)) {
      return res.status(400).json({ ok: false, error: 'Invalid Firebase URL' });
    }

    const base = url.replace(/\/+$/, '');
    const p = path ? '/' + path : '';
    const qs = new URLSearchParams();
    if (auth) qs.set('auth', auth);
    
    // Add .json for Firebase REST API
    const target = base + p + '.json' + (qs.toString() ? '?' + qs.toString() : '');

    const r = await fetch(target, {
      method: method.toUpperCase(),
      headers: { 'Accept': 'application/json' }
    });

    const text = await r.text();
    
    // Firebase sometimes returns plain text errors, so we wrap it safely
    let data;
    try { 
      data = JSON.parse(text); 
    } catch { 
      data = text; 
    }

    if (!r.ok) {
       return res.status(r.status).json({ ok: false, error: data.error || data || 'Firebase error' });
    }

    return res.status(200).json({ ok: true, data });
  } catch (err) {
    return res.status(500).json({ ok: false, error: 'Proxy error: ' + err.message });
  }
}
