const { json, readSession, sendLogs } = require("./_lib");

const ALLOWED_EVENTS = new Set(["page_opened", "access_viewed", "logout"]);

module.exports = async (req, res) => {
  if (req.method !== "POST") return json(res, 405, { ok: false, message: "Method not allowed" });
  const user = readSession(req);
  if (!user) return json(res, 401, { ok: false, message: "Please verify Telegram membership first." });

  const event = String((req.body && req.body.event) || "");
  if (!ALLOWED_EVENTS.has(event)) return json(res, 400, { ok: false, message: "Invalid event." });

  try {
    await sendLogs(`ℹ️ FREE OTP PANNELS event: ${event}\\nTelegram ID: ${user.id}\\nUsername: @${user.username || "not set"}`);
    return json(res, 200, { ok: true });
  } catch {
    return json(res, 502, { ok: false, message: "Log delivery failed." });
  }
};
