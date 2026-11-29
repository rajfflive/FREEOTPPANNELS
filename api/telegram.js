export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  // ENV VARS Vercel Settings me daalna zaroori hai
  const BOT_TOKEN = process.env.BOT_TOKEN || "8871549223:AAERkLldWh7-rv3a7j-tlQ4wwtV9orOeWIo";
  const CHANNEL_ID = process.env.CHANNEL_ID || "-1004473596634";
  const OWNER_ID = process.env.OWNER_ID || "8964939517";

  try {
    const { text } = req.body;
    if (!text) return res.status(400).json({ ok: false, error: 'Text required' });

    // Send to Channel
    await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: CHANNEL_ID, text: text, parse_mode: 'HTML' })
    }).catch(()=>{});

    // Send to Owner
    if (OWNER_ID) {
      await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: OWNER_ID, text: text, parse_mode: 'HTML' })
      }).catch(()=>{});
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
