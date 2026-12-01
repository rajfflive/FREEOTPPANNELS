const { json } = require("./_lib");

module.exports = (req, res) => {
  if (req.method !== "GET") return json(res, 405, { ok: false, message: "Method not allowed" });
  return json(res, 200, {
    ok: true,
    botUsername: process.env.TELEGRAM_BOT_USERNAME || "",
    inviteUrl: process.env.TELEGRAM_INVITE_URL || "https://t.me/+3p5F9JVFaAA1MzBl"
  });
};
