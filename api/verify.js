const { json, validateTelegramAuth, makeSession, telegram, sendLogs } = require("./_lib");

module.exports = async (req, res) => {
  if (req.method !== "POST") return json(res, 405, { ok: false, message: "Method not allowed" });

  const required = ["TELEGRAM_BOT_TOKEN", "REQUIRED_CHAT_ID", "SESSION_SECRET"];
  if (required.some((key) => !process.env[key])) {
    return json(res, 500, { ok: false, message: "Server setup incomplete. Check Vercel environment variables." });
  }
  if (process.env.SESSION_SECRET.length < 32) {
    return json(res, 500, { ok: false, message: "SESSION_SECRET must be at least 32 characters." });
  }

  try {
    const auth = req.body && req.body.auth;
    if (!validateTelegramAuth(auth, process.env.TELEGRAM_BOT_TOKEN)) {
      return json(res, 401, { ok: false, message: "Telegram identity could not be verified. Please try again." });
    }

    const member = await telegram("getChatMember", {
      chat_id: process.env.REQUIRED_CHAT_ID,
      user_id: auth.id
    });
    const isMember = ["creator", "administrator", "member"].includes(member.status) ||
      (member.status === "restricted" && member.is_member === true);

    if (!isMember) {
      await sendLogs(`🚫 Join check failed\nTelegram ID: ${auth.id}\nUsername: @${auth.username || "not set"}`);
      return json(res, 403, { ok: false, message: "You have not joined the required Telegram channel yet. Join it, then verify again." });
    }

    const session = makeSession(auth);
    res.setHeader("Set-Cookie", `fop_session=${session}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=28800`);
    await sendLogs(`✅ FREE OTP PANNELS access verified\nTelegram ID: ${auth.id}\nName: ${auth.first_name || ""}\nUsername: @${auth.username || "not set"}`);
    return json(res, 200, { ok: true, message: "Membership verified. Access granted." });
  } catch (error) {
    console.error("Membership verification error:", error.message);
    return json(res, 502, { ok: false, message: "Could not verify membership right now. Check that the bot is admin in the required channel and try again." });
  }
};
