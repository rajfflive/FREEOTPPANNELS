// api/share.js
// AES-GCM encrypt/decrypt for share links. Key material server-side only.

import crypto from 'crypto';

const SECRET = process.env.SHARE_SECRET || 'change-this-in-vercel-env';

function deriveKey(salt) {
  return crypto.createHash('sha256').update(SECRET + salt).digest();
}

function b64url(buf) {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64url(str) {
  let s = str.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return Buffer.from(s, 'base64');
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', process.env.ALLOWED_ORIGIN || '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false });

  try {
    const { action, payload } = req.body || {};

    if (action === 'encrypt') {
      const json = JSON.stringify(payload);
      const salt = crypto.randomBytes(8);
      const iv = crypto.randomBytes(12);
      const key = deriveKey(salt);
      const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
      const enc = Buffer.concat([cipher.update(json, 'utf8'), cipher.final()]);
      const tag = cipher.getAuthTag();
      const combined = Buffer.concat([salt, iv, tag, enc]);
      return res.status(200).json({ ok: true, token: b64url(combined) });
    }

    if (action === 'decrypt') {
      const combined = unb64url(payload);
      if (combined.length < 8 + 12 + 16 + 1) return res.status(400).json({ ok: false });
      const salt = combined.subarray(0, 8);
      const iv = combined.subarray(8, 20);
      const tag = combined.subarray(20, 36);
      const enc = combined.subarray(36);
      const key = deriveKey(salt);
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(tag);
      const dec = Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
      return res.status(200).json({ ok: true, payload: JSON.parse(dec) });
    }

    return res.status(400).json({ ok: false, error: 'Unknown action' });
  } catch (err) {
    return res.status(400).json({ ok: false, error: 'Bad payload' });
  }
}
