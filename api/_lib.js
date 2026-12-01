const crypto = require("crypto");

function json(res, status, body) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  return res.end(JSON.stringify(body));
}

function safeEqual(a, b) {
  const aa = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return aa.length === bb.length && crypto.timingSafeEqual(aa, bb);
}

function validateTelegramAuth(auth, botToken) {
  if (!auth || typeof auth !== "object" || !auth.hash || !auth.id || !auth.auth_date) return false;
  const authDate = Number(auth.auth_date);
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(authDate) || authDate > now + 60 || now - authDate > 86400) return false;

  const dataCheckString = Object.keys(auth)
    .filter((key) => key !== "hash" && auth[key] !== undefined && auth[key] !== null)
    .sort()
    .map((key) => `${key}=${auth[key]}`)
    .join("\n");

  const secretKey = crypto.createHash("sha256").update(botToken).digest();
  const expected = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");
  return safeEqual(expected, auth.hash);
}

function makeSession(user) {
  const payload = Buffer.from(JSON.stringify({
    id: String(user.id),
    username: String(user.username || "").slice(0, 64),
    first_name: String(user.first_name || "").slice(0, 64),
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 8
  })).toString("base64url");
  const sig = crypto.createHmac("sha256", process.env.SESSION_SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function readSession(req) {
  const cookie = req.headers.cookie || "";
  const match = cookie.match(/(?:^|;\\s*)fop_session=([^;]+)/);
  if (!match || !process.env.SESSION_SECRET) return null;
  const parts = match[1].split(".");
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  const expected = crypto.createHmac("sha256", process.env.SESSION_SECRET).update(payload).digest("base64url");
  if (!safeEqual(expected, signature)) return null;
  try {
    const user = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!user.id || user.exp < Math.floor(Date.now() / 1000)) return null;
    return user;
  } catch { return null; }
}

async function telegram(method, body) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("Telegram bot is not configured");
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000)
  });
  const data = await response.json();
  if (!response.ok || !data.ok) throw new Error(data.description || `Telegram ${method} failed`);
  return data.result;
}

async function sendLogs(message) {
  const destinations = [
    process.env.OWNER_USER_ID,
    process.env.TELEGRAM_LOG_CHANNEL_ID
  ].filter(Boolean);
  const results = await Promise.allSettled(
    [...new Set(destinations)].map((chat_id) => telegram("sendMessage", {
      chat_id,
      text: message,
      disable_web_page_preview: true
    }))
  );
  return results.some((r) => r.status === "fulfilled");
}

module.exports = { json, validateTelegramAuth, makeSession, readSession, telegram, sendLogs };
