export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const reqUrl = new URL(req.url, `http://${req.headers.host}`);
    const urlParam = reqUrl.searchParams.get('url');
    const authParam = reqUrl.searchParams.get('auth');

    if (!urlParam) return res.status(400).json({ ok: false, error: 'Missing URL' });

    const base = urlParam.replace(/\/+$/, '');
    const qs = new URLSearchParams();
    if (authParam) qs.set('auth', authParam);
    
    const target = base + '/devices.json' + (qs.toString() ? '?' + qs.toString() : '');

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
    if (!data) return res.status(200).json({ ok: true, devices: [] });

    // --- SMART PARSING ON SERVER ---
    let cleanDevices = Object.keys(data).map(k => {
      let d = data[k];
      let isOn = false;
      if (typeof d.status === 'boolean') isOn = d.status;
      else if (typeof d.status === 'string') isOn = d.status.toLowerCase() === 'online' || d.status === 'true' || d.status === '1';
      
      let lastSeenRaw = d.lastSeen || d.last_seen || d.lastOnline || d.timestamp || d.time;
      let lastSeen = lastSeenRaw ? parseInt(lastSeenRaw) : 0;
      if(lastSeen > 0 && lastSeen < 9999999999) lastSeen *= 1000;
      // 3 minute window for online
      if(lastSeen > 0 && Date.now() - lastSeen < 180000) isOn = true;

      let sims = []; if(d.sims) sims = Array.isArray(d.sims) ? d.sims : Object.values(d.sims);
      let name = d.modelName || d.model || d.deviceName || d.brand || d.mobilesdk || d.model_name || k;
      let phone = "—";
      const phoneCandidates = [d.mobNo, d.number, d.phone, d.mobile, d.phoneNumber, d.phonenumber];
      for (const c of phoneCandidates) { if (c && c !== "—" && String(c).trim()) { phone = String(c); break; } }
      if (phone === "—" && sims.length > 0) { for (let s of sims) { if (s && (s.phoneNumber || s.number || s.mobile)) { phone = s.phoneNumber || s.number || s.mobile; break; } } }
      
      let android = d.androidV || d.androidVersion || d.android || d.osVersion || "—";
      let network = d.service_provider || d.network || d.carrier || d.operator || "—";
      let batteryStr = String(d.battery || d.batteryLevel || "0%");
      let ip = d.ip_address || d.ip || d.ipAddress || "—";

      return { 
        id: k, 
        name, 
        number: phone, 
        android, 
        network, 
        batteryStr, 
        battery: parseInt(batteryStr.replace(/\D/g, '')) || 0, 
        ip, 
        online: isOn,
        lastSeen
      };
    });

    return res.status(200).json({ ok: true, devices: cleanDevices });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.name === 'AbortError' ? 'Request Timeout' : err.message });
  }
}
