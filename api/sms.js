// api/sms.js
// Firebase proxy. Keeps auth keys server-side when needed.

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', process.env.ALLOWED_ORIGIN || '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const { url, path, method = 'GET', body, auth } = req.query.method
      ? req.body || {}
      : { url: req.query.url, path: req.query.path, method: req.query.method, auth: req.query.auth };

    if (!url || !/^https?:\/\//.test(url)) {
      return res.status(400).json({ ok: false, error: 'Invalid url' });
    }

    const base = url.replace(/\/+$/, '');
    const p = path ? '/' + path : '';
    const qs = new URLSearchParams();
    if (auth) qs.set('auth', auth);
    const target = base + p + '.json' + (qs.toString() ? '?' + qs.toString() : '');

    const opts = {
      method: method.toUpperCase(),
      headers: { 'Accept': 'application/json' }
    };
    if (body && ['PUT', 'POST', 'PATCH'].includes(opts.method)) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }

    const r = await fetch(target, opts);
    const text = await r.text();
    let data;
    try { data = JSON.parse(text); } catch { data = text; }

    return res.status(r.status).json({ ok: r.ok, status: r.status, data });
  } catch (err) {
    return res.status(500).json({ ok: false, error: 'Proxy error' });
  }
}
