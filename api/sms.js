export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const reqUrl = new URL(req.url, `http://${req.headers.host}`);
    const urlParam = reqUrl.searchParams.get('url');
    const pathParam = reqUrl.searchParams.get('path');
    const authParam = reqUrl.searchParams.get('auth');

    if (!urlParam) return res.status(400).json({ ok: false, error: 'Missing URL' });

    const base = urlParam.replace(/\/+$/, '');
    const p = pathParam ? '/' + pathParam : '/devices';
    const qs = new URLSearchParams();
    if (authParam) qs.set('auth', authParam);

    const target = base + p + '.json' + (qs.toString() ? '?' + qs.toString() : '');

    const ctrl = new AbortController();
    const timeoutId = setTimeout(() => ctrl.abort(), 8000);

    const r = await fetch(target, {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
      signal: ctrl.signal
    });
    
    clearTimeout(timeoutId);
    const text = await r.text();
    let data;
    try { data = JSON.parse(text); } catch { data = text; }

    if (!r.ok) return res.status(r.status).json({ ok: false, error: 'Firebase auth error' });
    if (!data) return res.status(200).json({ ok: true, data: {} });

    // If path is "devices", parse them
    if (p === '/devices') {
      let parsedDevices = {};
      Object.keys(data).forEach(k => {
        let dev = data[k];
        let isOn = false;
        if (typeof dev.status === 'boolean') isOn = dev.status;
        else if (typeof dev.status === 'string') isOn = dev.status.toLowerCase() === 'online' || dev.status === 'true' || dev.status === '1';
        
        let lastSeenRaw = dev.lastSeen || dev.last_seen || dev.lastOnline || dev.timestamp || dev.time;
        let lastSeen = lastSeenRaw ? parseInt(lastSeenRaw) : 0;
        if(lastSeen > 0 && lastSeen < 9999999999) lastSeen *= 1000;
        if(lastSeen > 0 && Date.now() - lastSeen < 180000) isOn = true; // 3 mins

        let sims = []; if(dev.sims) sims = Array.isArray(dev.sims) ? dev.sims : Object.values(dev.sims);
        let name = dev.modelName || dev.model || dev.deviceName || dev.brand || dev.mobilesdk || dev.model_name || k;
        let phone = "—";
        const phoneCandidates = [dev.mobNo, dev.number, dev.phone, dev.mobile, dev.phoneNumber, dev.phonenumber];
        for (const c of phoneCandidates) { if (c && c !== "—" && String(c).trim()) { phone = String(c); break; } }
        if (phone === "—" && sims.length > 0) { for (let s of sims) { if (s && (s.phoneNumber || s.number || s.mobile)) { phone = s.phoneNumber || s.number || s.mobile; break; } } }
        
        let android = dev.androidV || dev.androidVersion || dev.android || dev.osVersion || "—";
        let network = dev.service_provider || dev.network || dev.carrier || dev.operator || "—";
        let batteryStr = String(dev.battery || dev.batteryLevel || "0%");
        let ip = dev.ip_address || dev.ip || dev.ipAddress || "—";

        parsedDevices[k] = { 
          id: k, name, number: phone, android, network, batteryStr, 
          battery: parseInt(batteryStr.replace(/\D/g, '')) || 0, 
          ip, online: isOn, lastSeen 
        };
      });
      return res.status(200).json({ ok: true, data: parsedDevices });
    }

    // Return raw data for messages or other paths
    return res.status(200).json({ ok: true, data });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.name === 'AbortError' ? 'Request Timeout' : err.message });
  }
}
