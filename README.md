# FREE OTP PANNELS — Vercel starter

A responsive Telegram join-gate landing page. The browser never receives the Telegram bot token. Membership is checked server-side using Telegram's `getChatMember` API, and successful/failed checks are logged to the configured owner and log channel.

## Important scope

This project is an access-gated landing page only. It does not collect, forward, or store OTPs, passwords, or third-party account verification codes. Add only lawful features that you are authorized to operate.

## 1. Create/configure the Telegram bot

1. Create a bot with **@BotFather** and copy its token.
2. Set the bot username (without `@`) in Vercel as `TELEGRAM_BOT_USERNAME`.
3. Add the bot as an **administrator** to the channel users must join (`REQUIRED_CHAT_ID`). It needs permission to view members; admin status is required for reliable `getChatMember` checks.
4. Add the bot to the log destination channel and allow it to post messages.
5. Set `REQUIRED_CHAT_ID` to the numeric ID of the join-gate channel. The invite link alone is not enough for a membership check.

The provided invite link is prefilled as `https://t.me/+3p5F9JVFaAA1MzBl`. The log channel ID and owner ID are prefilled from your instructions.

## 2. Vercel environment variables

In Vercel → Project → Settings → Environment Variables, add:

| Name | Value |
|---|---|
| `TELEGRAM_BOT_TOKEN` | Your BotFather token (secret) |
| `TELEGRAM_BOT_USERNAME` | Bot username, without `@` |
| `REQUIRED_CHAT_ID` | Numeric ID of the channel people must join |
| `TELEGRAM_LOG_CHANNEL_ID` | `-1004473596634` |
| `OWNER_USER_ID` | `8964939517` |
| `SESSION_SECRET` | Random secret, 32+ characters |
| `TELEGRAM_INVITE_URL` | `https://t.me/+3p5F9JVFaAA1MzBl` |

Generate a session secret locally with `openssl rand -hex 32`. Do not paste the bot token into chat, HTML, JavaScript, GitHub, or this ZIP. `.env` is ignored by Git.

## 3. Deploy

1. Extract this ZIP.
2. Create a new GitHub repository and upload all extracted files (including the `api` and `public` folders).
3. In Vercel, choose **Add New → Project**, import the repository, and deploy. No build command is required.
4. Add the environment variables above, then redeploy.
5. Open the Vercel URL and test with an account that has joined the required channel.

## 4. Security notes

- Frontend HTML/CSS/JS is always downloadable by website visitors. This project does not promise to hide browser source.
- The Telegram bot token and session signing secret are used only by serverless API routes.
- Firebase is not included; this fresh starter does not need Firebase. If you later add Firebase, enforce access with Firebase Security Rules and keep Admin SDK credentials server-side.
- The Telegram Login Widget validates the Telegram identity cryptographically on the server. A button click alone never grants access.
- The session cookie is HttpOnly, Secure, SameSite=Lax, and expires after 8 hours.
- Set environment variables for **Production, Preview, and Development** as appropriate. Redeploy after changing them.

## Project structure

```text
.
├── api/
│   ├── _lib.js
│   ├── config.js
│   ├── verify.js
│   └── log.js
├── public/
│   ├── index.html
│   ├── style.css
│   └── app.js
├── .env.example
├── .gitignore
├── package.json
├── vercel.json
└── README.md
```
